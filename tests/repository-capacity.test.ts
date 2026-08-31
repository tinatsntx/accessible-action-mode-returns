import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Principal } from '../lib/contracts';
import type { CommerceSource } from '../lib/commerce/source';
import { MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE } from '../db/runtime-schema';
import { ITEM_IDS, SYNTHETIC_ORDER_ID } from '../lib/policy';

const testState = vi.hoisted(() => ({
  db: undefined as D1Database | undefined,
  sourceCreations: 0,
  orderReads: 0,
  optionsReads: 0,
}));

vi.mock('@/db', () => ({
  getD1: () => {
    if (!testState.db) throw new Error('Test D1 is not ready.');
    return testState.db;
  },
}));

// Keep cache tests deterministic without making a network request. The
// wrapper presents the same verified fixture through either source mode and
// counts only the calls that should be shared by the repository cache.
vi.mock('../lib/commerce/factory', async () => {
  const actual = await vi.importActual<typeof import('../lib/commerce/factory')>('../lib/commerce/factory');
  const syntheticSource = {
    mode: 'synthetic' as const,
    label: 'Synthetic merchant',
    authoritativeRead: 'synthetic_policy' as const,
    executionMode: 'simulated_only' as const,
  } as const;
  const shopifySource = {
    mode: 'shopify_development' as const,
    label: 'Shopify development store',
    authoritativeRead: 'shopify_admin_graphql' as const,
    executionMode: 'simulated_only' as const,
  } as const;
  return {
    ...actual,
    createCommerceSource: vi.fn(() => {
      testState.sourceCreations += 1;
      const base = actual.createCommerceSource({ AAM_COMMERCE_SOURCE: 'synthetic' });
      const shopifyMode = process.env.AAM_COMMERCE_SOURCE === 'shopify_development';
      const sourceIndicator = shopifyMode ? shopifySource : syntheticSource;
      const source = {
        kind: shopifyMode ? 'shopify_development' as const : 'synthetic' as const,
        simulatedOnly: !shopifyMode,
        readOnly: true as const,
        async getOrder(orderId: string, context?: Parameters<CommerceSource['getOrder']>[1]) {
          testState.orderReads += 1;
          const read = await base.getOrder(orderId, context);
          if (!shopifyMode) return read;
          return {
            ...read,
            order: { ...read.order, source: sourceIndicator },
            provider: {
              ...read.provider,
              provider: 'shopify_development' as const,
              source: sourceIndicator,
              providerOrderId: 'gid://shopify/Order/2048',
              providerOrderName: 'AAM-2048',
              providerRevision: 'shopify-revision-1',
              deadlineKnown: false,
            },
          };
        },
        async getReturnExchangeOptions(
          order: Parameters<CommerceSource['getReturnExchangeOptions']>[0],
          itemIds: readonly string[],
          context?: Parameters<CommerceSource['getReturnExchangeOptions']>[2],
        ) {
          testState.optionsReads += 1;
          if (!shopifyMode) return base.getReturnExchangeOptions(order, itemIds, context);
          const syntheticOrder = {
            ...order,
            order: { ...order.order, source: syntheticSource },
            provider: { ...order.provider, provider: 'synthetic' as const, source: syntheticSource },
          };
          const result = await base.getReturnExchangeOptions(syntheticOrder, itemIds, context);
          return {
            ...result,
            options: { ...result.options, source: sourceIndicator, policyVersion: 'fake-shopify-policy-v1' },
            provider: { ...result.provider, provider: 'shopify_development' as const, source: sourceIndicator },
          };
        },
        calculateReturn: base.calculateReturn.bind(base),
      } satisfies CommerceSource;
      return source;
    }),
  };
});

const repository = await import('../lib/repository');

const BASE_TIME = new Date('2026-08-31T16:00:00.000Z');
const COMMERCE_ENV_KEYS = [
  'AAM_COMMERCE_SOURCE',
  'SHOPIFY_SHOP',
  'SHOPIFY_CLIENT_ID',
  'SHOPIFY_CLIENT_SECRET',
  'SHOPIFY_ORDER_ID',
] as const;
const environmentBeforeTest = new Map<string, string | undefined>();
const HERO_INTENTS = [
  { itemId: ITEM_IDS.jacket, preferredOutcome: 'refund' as const },
  {
    itemId: ITEM_IDS.shoes,
    preferredOutcome: 'exchange' as const,
    exchangeVariantId: 'SHOES-SIZE-9',
    fallbackOutcome: 'refund' as const,
    maximumAdditionalCost: '0.00',
  },
  { itemId: ITEM_IDS.coffee, preferredOutcome: 'keep' as const },
];

function principal(id: string): Principal {
  return { id, displayName: id, localDevelopment: false };
}

function setShopifyEnvironment() {
  process.env.AAM_COMMERCE_SOURCE = 'shopify_development';
  process.env.SHOPIFY_SHOP = 'aam-returns-test.myshopify.com';
  process.env.SHOPIFY_CLIENT_ID = 'capacity-client-id';
  process.env.SHOPIFY_CLIENT_SECRET = 'capacity-client-secret';
  process.env.SHOPIFY_ORDER_ID = 'gid://shopify/Order/2048';
}

function setSyntheticEnvironment() {
  process.env.AAM_COMMERCE_SOURCE = 'synthetic';
  delete process.env.SHOPIFY_SHOP;
  delete process.env.SHOPIFY_CLIENT_ID;
  delete process.env.SHOPIFY_CLIENT_SECRET;
  delete process.env.SHOPIFY_ORDER_ID;
}

async function stageHero(actor: Principal, now = BASE_TIME) {
  return repository.stageResolutionPlan(actor, {
    orderId: SYNTHETIC_ORDER_ID,
    expectedOrderVersion: 1,
    intents: HERO_INTENTS,
    preferredReturnMethod: 'any_free_method',
  }, { now });
}

function planStatement(
  workspaceId: string,
  planId: string,
  status: 'staged' | 'approved' | 'rejected' | 'applied',
  expiresAt: string,
) {
  return testState.db!.prepare(`INSERT INTO resolution_plans
    (workspace_id, plan_id, order_id, plan_version, expected_order_version, policy_version,
      item_versions_json, intents_json, status, summary, total_refund_minor, total_additional_cost_minor,
      return_method_json, fees_json, blocked_items_json, exact_diff_json, expires_at, created_by,
      created_at, updated_at)
    VALUES (?, ?, ?, 1, 1, 'aam-returns-policy-v1', ?, ?, ?, 'capacity test plan', 0, 0, NULL, '[]', '[]', '[]', ?, ?, ?, ?)`)
    .bind(
      workspaceId,
      planId,
      SYNTHETIC_ORDER_ID,
      JSON.stringify({
        [ITEM_IDS.jacket]: 'item-v1',
        [ITEM_IDS.shoes]: 'item-v1',
        [ITEM_IDS.coffee]: 'item-v1',
      }),
      JSON.stringify(HERO_INTENTS),
      status,
      expiresAt,
      'capacity-test',
      BASE_TIME.toISOString(),
      BASE_TIME.toISOString(),
  );
}

async function seedControlKeys(
  workspaceId: string,
  count: number,
  options?: { firstKey?: string; prefix?: string },
) {
  const prefix = options?.prefix ?? 'capacity-control:';
  const firstKey = options?.firstKey ?? `${prefix}000`;
  await testState.db!.prepare(`WITH RECURSIVE numbers(n) AS (
      SELECT 0
      UNION ALL
      SELECT n + 1 FROM numbers WHERE n < ?
    )
    INSERT INTO demo_control_idempotency (workspace_id, event_key, event_type, created_at)
    SELECT ?, CASE WHEN n = 0 THEN ? ELSE ? || printf('%03d', n) END, 'capacity_test', ?
    FROM numbers`)
    .bind(count - 1, workspaceId, firstKey, prefix, BASE_TIME.toISOString())
    .run();
}

describe('repository capacity controls', () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default { fetch() { return new Response("ok"); } }',
        compatibilityDate: '2026-08-28',
        d1Databases: { DB: 'accessible-action-mode-capacity-test-db' },
      }),
    );
    testState.db = await miniflare.getD1Database('DB');
  });

  beforeEach(() => {
    environmentBeforeTest.clear();
    for (const key of COMMERCE_ENV_KEYS) environmentBeforeTest.set(key, process.env[key]);
    testState.sourceCreations = 0;
    testState.orderReads = 0;
    testState.optionsReads = 0;
    vi.stubGlobal('fetch', vi.fn());
    setShopifyEnvironment();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of COMMERCE_ENV_KEYS) {
      const value = environmentBeforeTest.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    environmentBeforeTest.clear();
  });

  afterAll(async () => {
    await miniflare.dispose();
  });

  it('reuses one configured source and single-flights verified reads across workspaces', async () => {
    const [first, second] = await Promise.all([
      repository.getWorkspace(principal('capacity-cache-a'), { now: BASE_TIME }),
      repository.getWorkspace(principal('capacity-cache-b'), { now: BASE_TIME }),
    ]);

    expect(first.source.mode).toBe('shopify_development');
    expect(second.source.mode).toBe('shopify_development');
    expect(testState.sourceCreations).toBe(1);
    expect(testState.orderReads).toBe(1);
    expect(testState.optionsReads).toBe(1);
  });

  it('refreshes cached policy facts when a requested read crosses an item deadline', async () => {
    setShopifyEnvironment();
    const beforeDeadline = new Date('2026-09-30T23:59:58.999Z');
    const afterDeadline = new Date('2026-10-01T00:00:00.000Z');
    const before = await repository.getWorkspace(principal('capacity-deadline-before'), { now: beforeDeadline });
    expect(before.options.optionsByItem.every((item) => item.eligible)).toBe(true);

    const after = await repository.getWorkspace(principal('capacity-deadline-after'), { now: afterDeadline });
    expect(after.options.optionsByItem.every((item) => !item.eligible)).toBe(true);
    expect(testState.orderReads).toBe(2);
    expect(testState.optionsReads).toBe(2);
  });

  it('invalidates source and read caches when configuration or fetch identity changes', async () => {
    await repository.getWorkspace(principal('capacity-config-a'), { now: BASE_TIME });
    expect(testState.sourceCreations).toBe(1);
    expect(testState.orderReads).toBe(1);

    process.env.SHOPIFY_CLIENT_SECRET = 'capacity-client-secret-rotated';
    await repository.getWorkspace(principal('capacity-config-b'), { now: BASE_TIME });
    expect(testState.sourceCreations).toBe(2);
    expect(testState.orderReads).toBe(2);
    expect(testState.optionsReads).toBe(2);

    vi.stubGlobal('fetch', vi.fn());
    await repository.getWorkspace(principal('capacity-fetch-identity'), { now: BASE_TIME });
    expect(testState.sourceCreations).toBe(3);
    expect(testState.orderReads).toBe(3);
  });

  it('preserves synthetic source behavior while sharing its bounded fixture read', async () => {
    setSyntheticEnvironment();
    const first = await repository.getWorkspace(principal('capacity-synthetic-a'), { now: BASE_TIME });
    const second = await repository.getWorkspace(principal('capacity-synthetic-b'), { now: BASE_TIME });

    expect(first.source.mode).toBe('synthetic');
    expect(second.source.mode).toBe('synthetic');
    expect(first.order.orderId).toBe(SYNTHETIC_ORDER_ID);
    expect(first.order.items).toHaveLength(3);
    expect(testState.sourceCreations).toBe(1);
    expect(testState.orderReads).toBe(1);
    expect(testState.optionsReads).toBe(1);
  });

  it('bounds rejection audit IDs and retains only the newest audit and demo events', async () => {
    const actor = principal('capacity-retention');
    const workspaceId = `shopify_development:${actor.id}`;
    await repository.getWorkspace(actor, { now: BASE_TIME });
    const oversizedResourceId = `${'R'.repeat(300)}\nsecret-control-value`;
    await repository.recordRejectedOperation(actor, {
      operation: 'apply',
      code: 'INVALID_INPUT',
      resourceId: oversizedResourceId,
      toolName: 'apply_approved_resolution',
    });
    const oversized = await testState.db!
      .prepare(`SELECT resource_id FROM resolution_audit_events
        WHERE workspace_id = ? ORDER BY sequence DESC LIMIT 1`)
      .bind(workspaceId)
      .first<{ resource_id: string | null }>();
    expect(oversized?.resource_id).toBeNull();
    expect(JSON.stringify(oversized)).not.toContain('secret-control-value');

    await testState.db!.batch(Array.from({ length: 100 }, (_, index) => testState.db!.prepare(`INSERT INTO resolution_audit_events
      (workspace_id, event_id, sequence, event_type, tool_name, resource_type, resource_id,
        actor_id, outcome, details_json, created_at)
      VALUES (?, ?, ?, 'capacity_test', 'apply_approved_resolution', 'workflow_resource', ?, ?, 'rejected', '{}', ?)`)
      .bind(
        workspaceId,
        `capacity-audit-${index}`,
        index + 2,
        `PLAN-${index}`,
        actor.id,
        new Date(BASE_TIME.getTime() + (index + 1) * 1_000).toISOString(),
      )));
    await testState.db!.batch(Array.from({ length: 40 }, (_, index) => testState.db!.prepare(`INSERT INTO demo_events (workspace_id, event_key, event_type, created_at)
      VALUES (?, ?, 'capacity_test', ?)`)
      .bind(workspaceId, `capacity:${String(index).padStart(3, '0')}`, new Date(BASE_TIME.getTime() + index * 1_000).toISOString())));

    const auditCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_audit_events WHERE workspace_id = ?')
      .bind(workspaceId)
      .first<{ count: number }>();
    const demoRows = await testState.db!
      .prepare('SELECT event_key FROM demo_events WHERE workspace_id = ? ORDER BY created_at ASC')
      .bind(workspaceId)
      .all<{ event_key: string }>();

    expect(Number(auditCount?.count)).toBeLessThanOrEqual(80);
    expect(demoRows.results).toHaveLength(32);
    expect(demoRows.results[0]?.event_key).toBe('capacity:008');
    expect(demoRows.results.at(-1)?.event_key).toBe('capacity:039');
  });

  it('keeps synthetic control idempotency durable after demo-event retention', async () => {
    setSyntheticEnvironment();
    const actor = principal('capacity-demo-idempotency');
    await repository.resetDemoWorkspace(actor, { idempotencyKey: 'protected-reset' }, { now: BASE_TIME });
    const staged = await stageHero(actor, new Date(BASE_TIME.getTime() + 1_000));

    await testState.db!.batch(Array.from({ length: 40 }, (_, index) => testState.db!.prepare(`INSERT INTO demo_events
      (workspace_id, event_key, event_type, created_at) VALUES (?, ?, 'capacity_test', ?)`)
      .bind(
        actor.id,
        `retention-reset:${String(index).padStart(3, '0')}`,
        new Date(BASE_TIME.getTime() + (index + 2) * 1_000).toISOString(),
      )));
    const resetEvent = await testState.db!
      .prepare("SELECT event_key FROM demo_events WHERE workspace_id = ? AND event_key = 'reset:protected-reset'")
      .bind(actor.id)
      .first<{ event_key: string }>();
    expect(resetEvent).toBeNull();

    const repeatedReset = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'protected-reset' }, {
      now: new Date(BASE_TIME.getTime() + 45_000),
    });
    expect(repeatedReset).toMatchObject({ reset: true, repeated: true });
    expect(repeatedReset.workspace.plans.map((plan) => plan.planId)).toContain(staged.plan.planId);

    await repository.makeOrderStale(actor, { idempotencyKey: 'protected-stale' }, {
      now: new Date(BASE_TIME.getTime() + 46_000),
    });
    await testState.db!.batch(Array.from({ length: 40 }, (_, index) => testState.db!.prepare(`INSERT INTO demo_events
      (workspace_id, event_key, event_type, created_at) VALUES (?, ?, 'capacity_test', ?)`)
      .bind(
        actor.id,
        `retention-stale:${String(index).padStart(3, '0')}`,
        new Date(BASE_TIME.getTime() + (index + 47) * 1_000).toISOString(),
      )));
    const staleEvent = await testState.db!
      .prepare("SELECT event_key FROM demo_events WHERE workspace_id = ? AND event_key = 'stale_order:protected-stale'")
      .bind(actor.id)
      .first<{ event_key: string }>();
    expect(staleEvent).toBeNull();

    await expect(repository.makeOrderStale(actor, { idempotencyKey: 'protected-stale' }, {
      now: new Date(BASE_TIME.getTime() + 90_000),
    })).rejects.toMatchObject({ code: 'DUPLICATE_EXECUTION' });
    const order = await repository.getOrder(actor, SYNTHETIC_ORDER_ID, {
      auditTool: 'get_order',
      now: new Date(BASE_TIME.getTime() + 91_000),
    });
    expect(order.order.orderVersion).toBe('order-v2');
  });

  it('fails closed at the durable control-key cap without evicting old keys', async () => {
    setSyntheticEnvironment();
    const actor = principal('capacity-demo-idempotency-cap');
    await repository.getWorkspace(actor, { now: BASE_TIME });
    const workspaceId = actor.id;
    await seedControlKeys(workspaceId, MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE, {
      firstKey: 'reset:protected-cap-key',
    });

    await expect(repository.resetDemoWorkspace(actor, { idempotencyKey: 'new-cap-key' }, {
      now: new Date(BASE_TIME.getTime() + 1_000),
    })).rejects.toMatchObject({ code: 'DEMO_CONTROL_LIMIT_REACHED', status: 429 });
    const oldest = await testState.db!
      .prepare('SELECT event_key FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = ?')
      .bind(workspaceId, 'reset:protected-cap-key')
      .first<{ event_key: string }>();
    expect(oldest?.event_key).toBe('reset:protected-cap-key');
    const repeated = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'protected-cap-key' }, {
      now: new Date(BASE_TIME.getTime() + 2_000),
    });
    expect(repeated).toMatchObject({ reset: true, repeated: true });
  });

  it('serializes concurrent new controls at the durable key cap', async () => {
    setSyntheticEnvironment();
    const actor = principal('capacity-demo-idempotency-race');
    await repository.getWorkspace(actor, { now: BASE_TIME });
    const workspaceId = actor.id;
    await seedControlKeys(workspaceId, MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE - 1, {
      prefix: 'capacity-race:',
    });

    const outcomes = await Promise.allSettled([
      repository.resetDemoWorkspace(actor, { idempotencyKey: 'race-a' }, {
        now: new Date(BASE_TIME.getTime() + 1_000),
      }),
      repository.resetDemoWorkspace(actor, { idempotencyKey: 'race-b' }, {
        now: new Date(BASE_TIME.getTime() + 1_000),
      }),
    ]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome.status === 'rejected').map((outcome) => outcome.reason)).toEqual([
      expect.objectContaining({ code: 'DEMO_CONTROL_LIMIT_REACHED', status: 429 }),
    ]);
    const count = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM demo_control_idempotency WHERE workspace_id = ?')
      .bind(workspaceId)
      .first<{ count: number }>();
    expect(Number(count?.count)).toBe(MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE);
  });

  it('reclaims only terminal plan history before the capacity guard', async () => {
    setSyntheticEnvironment();
    const actor = principal('capacity-plan-reclaim');
    const workspace = await repository.getWorkspace(actor, { now: BASE_TIME });
    const workspaceId = actor.id;
    const future = new Date(BASE_TIME.getTime() + 60_000).toISOString();
    const expired = new Date(BASE_TIME.getTime() - 60_000).toISOString();

    await testState.db!.batch([
      ...Array.from({ length: 60 }, (_, index) => planStatement(workspaceId, `PLAN-REJECTED-${index}`, 'rejected', future)),
      planStatement(workspaceId, 'PLAN-APPLIED', 'applied', future),
      planStatement(workspaceId, 'PLAN-EXPIRED', 'staged', expired),
      planStatement(workspaceId, 'PLAN-CURRENT-STAGED', 'staged', future),
      planStatement(workspaceId, 'PLAN-CURRENT-APPROVED', 'approved', future),
    ]);
    await testState.db!.prepare(`INSERT INTO resolution_executions
      (workspace_id, execution_id, plan_id, idempotency_key, order_version_before, order_version_after,
        status, result_json, created_at)
      VALUES (?, 'EXEC-CAPACITY', 'PLAN-APPLIED', 'capacity:execution', 1, 2, 'applied', '{}', ?)`)
      .bind(workspaceId, BASE_TIME.toISOString())
      .run();

    const staged = await stageHero(actor, BASE_TIME);
    expect(staged.plan.status).toBe('staged');

    const plans = await testState.db!
      .prepare('SELECT plan_id, status FROM resolution_plans WHERE workspace_id = ? ORDER BY plan_id')
      .bind(workspaceId)
      .all<{ plan_id: string; status: string }>();
    const executions = await testState.db!
      .prepare('SELECT plan_id FROM resolution_executions WHERE workspace_id = ?')
      .bind(workspaceId)
      .all<{ plan_id: string }>();

    expect(plans.results).toHaveLength(4);
    expect(plans.results.map((plan) => plan.plan_id)).toEqual(expect.arrayContaining([
      'PLAN-APPLIED',
      'PLAN-CURRENT-APPROVED',
      'PLAN-CURRENT-STAGED',
      staged.plan.planId,
    ]));
    expect(executions.results).toHaveLength(1);
    await expect(repository.applyApprovedResolution(actor, {
      planId: 'PLAN-APPLIED',
      expectedPlanVersion: 1,
      idempotencyKey: 'capacity:execution',
    }, { now: BASE_TIME })).rejects.toMatchObject({ code: 'DUPLICATE_EXECUTION' });
    expect(workspace.order.orderId).toBe(SYNTHETIC_ORDER_ID);
  });
});
