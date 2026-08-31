import { readFileSync } from 'node:fs';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Principal, ResolutionIntent } from '../lib/contracts';
import { MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE } from '../db/runtime-schema';
import { ITEM_IDS, POLICY_VERSION, SYNTHETIC_ORDER_ID } from '../lib/policy';

const testState = vi.hoisted(() => ({ db: undefined as D1Database | undefined }));

vi.mock('@/db', () => ({
  getD1: () => {
    if (!testState.db) throw new Error('Test D1 is not ready.');
    return testState.db;
  },
}));

const repository = await import('../lib/repository');
const migrationFiles = [
  '0000_worthless_tana_nile.sql',
  '0001_concerned_sharon_carter.sql',
  '0002_faithful_maggott.sql',
  '0003_steep_swarm.sql',
  '0004_accessible_action_mode_returns.sql',
  '0005_brave_sprite.sql',
  '0006_colossal_starjammers.sql',
  '0007_classy_charles_xavier.sql',
] as const;

function migrationStatements(file: (typeof migrationFiles)[number]) {
  return readFileSync(new URL(`../drizzle/${file}`, import.meta.url), 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

const heroIntents: ResolutionIntent[] = [
  { itemId: ITEM_IDS.jacket, preferredOutcome: 'refund' },
  {
    itemId: ITEM_IDS.shoes,
    preferredOutcome: 'exchange',
    exchangeVariantId: 'SHOES-SIZE-9',
    fallbackOutcome: 'refund',
    maximumAdditionalCost: '0.00',
  },
  { itemId: ITEM_IDS.coffee, preferredOutcome: 'keep' },
];

describe('D1 migration chain', () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default { fetch() { return new Response("ok"); } }',
        compatibilityDate: '2026-08-28',
        d1Databases: { DB: 'accessible-action-mode-migration-test-db' },
      }),
    );
    testState.db = await miniflare.getD1Database('DB');

    for (const [migrationIndex, file] of migrationFiles.entries()) {
      for (const statement of migrationStatements(file)) {
        await testState.db.prepare(statement).run();
      }
      if (migrationIndex === 3) {
        await testState.db
          .prepare(`INSERT INTO audit_events
            (workspace_id, id, sequence, event_type, actor_id, entity_type, details_json, created_at)
            VALUES ('legacy-workspace', 'legacy-sentinel', 1, 'legacy_sentinel', 'legacy-actor',
              'legacy_fixture', '{}', '2026-08-28T14:59:00.000Z')`)
          .run();
      }
      if (migrationIndex === 5) {
        await testState.db
          .prepare(`WITH RECURSIVE numbers(n) AS (
              SELECT 1
              UNION ALL
              SELECT n + 1 FROM numbers WHERE n < 81
            )
            INSERT INTO resolution_audit_events
              (workspace_id, event_id, sequence, event_type, tool_name, resource_type, resource_id,
                actor_id, outcome, details_json, created_at)
            SELECT 'legacy-overflow', 'legacy-audit-' || printf('%03d', n), n, 'legacy_audit', NULL,
              'order', 'AAM-2048', 'legacy-actor', 'success', '{}',
              datetime('2026-08-28 15:00:00', '+' || n || ' seconds') || '.000Z'
            FROM numbers`)
          .run();
        await testState.db
          .prepare(`WITH RECURSIVE numbers(n) AS (
              SELECT 0
              UNION ALL
              SELECT n + 1 FROM numbers WHERE n < 299
            )
            INSERT INTO demo_events (workspace_id, event_key, event_type, created_at)
            SELECT 'legacy-overflow',
              CASE n
                WHEN 0 THEN 'reset:legacy-pruned'
                WHEN 299 THEN 'reset:legacy-preserved'
                ELSE 'legacy-demo-' || printf('%03d', n)
              END,
              'legacy_demo',
              datetime('2026-08-28 15:00:00', '+' || n || ' seconds') || '.000Z'
            FROM numbers`)
          .run();
      }
    }
  }, 30_000);

  afterAll(async () => {
    await miniflare.dispose();
  });

  it('preserves historical tables and supports the converted returns repository', async () => {
    const tableResult = await testState.db!
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`)
      .all<{ name: string }>();
    const tableNames = tableResult.results.map((row) => row.name);

    expect(tableNames).toEqual(expect.arrayContaining([
      'audit_events',
      'inbound_events',
      'intake_requests',
      'recovery_actions',
      'recovery_batches',
      'clinics',
      'clinic_memberships',
      'audit_sequences',
      'workflow_mutation_guards',
      'shopper_workspaces',
      'orders',
      'order_items',
      'return_policies',
      'resolution_plans',
      'resolution_actions',
      'resolution_executions',
      'resolution_audit_events',
      'demo_control_idempotency',
      'demo_control_saturation',
      'demo_events',
      'commerce_source_snapshots',
    ]));
    const legacySentinel = await testState.db!
      .prepare(`SELECT event_type FROM audit_events WHERE id = 'legacy-sentinel'`)
      .first<{ event_type: string }>();
    expect(legacySentinel?.event_type).toBe('legacy_sentinel');

    const overflowAuditCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_audit_events WHERE workspace_id = ?')
      .bind('legacy-overflow')
      .first<{ count: number }>();
    const overflowAuditRange = await testState.db!
      .prepare('SELECT MIN(sequence) AS minimum, MAX(sequence) AS maximum FROM resolution_audit_events WHERE workspace_id = ?')
      .bind('legacy-overflow')
      .first<{ minimum: number; maximum: number }>();
    expect(Number(overflowAuditCount?.count)).toBe(80);
    expect(overflowAuditRange).toMatchObject({ minimum: 2, maximum: 81 });

    const overflowDemoCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM demo_events WHERE workspace_id = ?')
      .bind('legacy-overflow')
      .first<{ count: number }>();
    const overflowControlCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM demo_control_idempotency WHERE workspace_id = ?')
      .bind('legacy-overflow')
      .first<{ count: number }>();
    const overflowSaturation = await testState.db!
      .prepare('SELECT workspace_id FROM demo_control_saturation WHERE workspace_id = ?')
      .bind('legacy-overflow')
      .first<{ workspace_id: string }>();
    const preservedControl = await testState.db!
      .prepare("SELECT event_key FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = 'reset:legacy-preserved'")
      .bind('legacy-overflow')
      .first<{ event_key: string }>();
    const prunedControl = await testState.db!
      .prepare("SELECT event_key FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = 'reset:legacy-pruned'")
      .bind('legacy-overflow')
      .first<{ event_key: string }>();
    expect(Number(overflowDemoCount?.count)).toBe(32);
    expect(Number(overflowControlCount?.count)).toBe(MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE);
    expect(overflowSaturation?.workspace_id).toBe('legacy-overflow');
    expect(preservedControl?.event_key).toBe('reset:legacy-preserved');
    expect(prunedControl).toBeNull();

    const overflowActor: Principal = {
      id: 'legacy-overflow',
      displayName: 'Legacy Overflow Shopper',
      localDevelopment: true,
    };
    const preservedReplay = await repository.resetDemoWorkspace(overflowActor, {
      idempotencyKey: 'legacy-preserved',
    }, { now: new Date('2026-08-28T15:10:00.000Z') });
    expect(preservedReplay).toMatchObject({ reset: true, repeated: true });
    await expect(repository.resetDemoWorkspace(overflowActor, {
      idempotencyKey: 'legacy-pruned',
    }, { now: new Date('2026-08-28T15:10:01.000Z') })).rejects.toMatchObject({
      code: 'DEMO_CONTROL_LIMIT_REACHED',
      status: 429,
    });

    const actor: Principal = {
      id: 'migration-chain-shopper',
      displayName: 'Migration Chain Shopper',
      localDevelopment: true,
    };
    const workspace = await repository.getWorkspace(actor, {
      now: new Date('2026-08-28T15:00:00.000Z'),
    });

    expect(workspace.order.orderId).toBe(SYNTHETIC_ORDER_ID);
    expect(workspace.order.items).toHaveLength(3);

    const staged = await repository.stageResolutionPlan(actor, {
      orderId: SYNTHETIC_ORDER_ID,
      expectedOrderVersion: 1,
      intents: heroIntents,
      preferredReturnMethod: 'any_free_method',
    }, { now: new Date('2026-08-28T15:00:01.000Z') });
    expect(staged.plan).toMatchObject({
      planVersion: 'plan-v1',
      policyVersion: POLICY_VERSION,
      totalRefund: '74.00',
      totalAdditionalCost: '0.00',
      submitted: false,
    });

    await repository.decideResolutionPlan(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      decision: 'approve',
    }, { now: new Date('2026-08-28T15:00:02.000Z') });
    const applied = await repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'migration:apply:once',
    }, { now: new Date('2026-08-28T15:00:03.000Z') });
    expect(applied.result).toMatchObject({
      status: 'applied',
      refundPending: '$74.00',
      exchangeReserved: 'Stone · Size 9',
    });
    expect(applied.workspace.order.existingReturns).toEqual([
      { itemId: ITEM_IDS.jacket, outcome: 'refund', status: 'refund_pending' },
      { itemId: ITEM_IDS.shoes, outcome: 'exchange', status: 'exchange_reserved' },
    ]);

    const executionCount = await testState.db!
      .prepare(`SELECT COUNT(*) AS count FROM resolution_executions`)
      .first<{ count: number }>();
    expect(Number(executionCount?.count)).toBe(1);

    await repository.getOrder(actor, SYNTHETIC_ORDER_ID, {
      auditTool: 'get_order',
      now: new Date('2026-08-28T15:00:04.000Z'),
    });
    const audit = await testState.db!
      .prepare(`SELECT event_type, tool_name, outcome FROM resolution_audit_events
        WHERE tool_name = 'get_order'`)
      .first<{ event_type: string; tool_name: string | null; outcome: string }>();

    expect(audit).toEqual({
      event_type: 'order_read',
      tool_name: 'get_order',
      outcome: 'success',
    });
    const workflowAuditCount = await testState.db!
      .prepare(`SELECT COUNT(*) AS count FROM resolution_audit_events
        WHERE event_type IN ('resolution_plan_staged', 'resolution_plan_approved', 'resolution_applied')`)
      .first<{ count: number }>();
    expect(Number(workflowAuditCount?.count)).toBe(3);
  }, 60_000);
});
