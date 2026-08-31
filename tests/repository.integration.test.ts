import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Principal, ResolutionIntent } from '../lib/contracts';
import { calculateResolutionPlan, getReturnExchangeOptions, ITEM_IDS, POLICY_VERSION, SYNTHETIC_ORDER_ID } from '../lib/policy';

const testState = vi.hoisted(() => ({ db: undefined as D1Database | undefined }));

vi.mock('@/db', () => ({
  getD1: () => {
    if (!testState.db) throw new Error('Test D1 is not ready.');
    return testState.db;
  },
}));

const repository = await import('../lib/repository');
const baseTime = new Date('2026-08-28T15:00:00.000Z');

function principal(id: string): Principal {
  return { id, displayName: id, localDevelopment: true };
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

async function stage(actor: Principal, now = baseTime) {
  return repository.stageResolutionPlan(actor, {
    orderId: SYNTHETIC_ORDER_ID,
    expectedOrderVersion: 1,
    intents: heroIntents,
    preferredReturnMethod: 'any_free_method',
  }, { now });
}

async function approve(actor: Principal, planId: string, now = new Date(baseTime.getTime() + 1_000)) {
  return repository.decideResolutionPlan(actor, {
    planId,
    expectedPlanVersion: 1,
    decision: 'approve',
  }, { now });
}

describe('D1 returns workflow integration', () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default { fetch() { return new Response("ok"); } }',
        compatibilityDate: '2026-08-28',
        d1Databases: { DB: 'accessible-action-mode-test-db' },
      }),
    );
    testState.db = await miniflare.getD1Database('DB');
  });

  afterAll(async () => {
    await miniflare.dispose();
  });

  it('seeds one masked synthetic AAM-2048 workspace per authenticated principal', async () => {
    const alpha = principal('seed-alpha');
    const beta = principal('seed-beta');
    const [alphaWorkspace, betaWorkspace] = await Promise.all([
      repository.getWorkspace(alpha, { now: baseTime }),
      repository.getWorkspace(beta, { now: baseTime }),
    ]);

    for (const workspace of [alphaWorkspace, betaWorkspace]) {
      expect(workspace).toMatchObject({
        store: { id: 'morrow-and-pine', dataMode: 'synthetic' },
        order: {
          orderId: SYNTHETIC_ORDER_ID,
          orderVersion: 'order-v1',
          maskedRefundDestination: 'Original payment method (synthetic, masked)',
          readOnly: true,
        },
      });
      expect(workspace.order.items).toHaveLength(3);
      expect(workspace.order.items.map((item) => item.unitPrice)).toEqual(['74.00', '96.00', '119.00']);
      expect(workspace.plans).toHaveLength(0);
    }
    expect(alphaWorkspace.viewer.displayName).toBe('Local synthetic shopper');
    expect(betaWorkspace.viewer.displayName).toBe('Local synthetic shopper');
  });

  it('keeps plan identifiers and reads inside the authenticated workspace', async () => {
    const alpha = principal('isolation-alpha');
    const beta = principal('isolation-beta');
    const staged = await stage(alpha);

    await expect(repository.getResolutionPlan(beta, staged.plan.planId, { now: baseTime })).rejects.toMatchObject({
      code: 'PLAN_NOT_FOUND',
      status: 404,
    });
    expect((await repository.getWorkspace(beta, { now: baseTime })).plans).toHaveLength(0);
  });

  it('records authoritative read audits without changing order state', async () => {
    const actor = principal('read-audits');
    const before = await repository.getWorkspace(actor, { now: baseTime });
    const orderRead = await repository.getOrder(actor, SYNTHETIC_ORDER_ID, {
      auditTool: 'get_order',
      now: baseTime,
    });
    const optionsRead = await repository.getOptions(actor, {
      orderId: SYNTHETIC_ORDER_ID,
      itemIds: [ITEM_IDS.jacket, ITEM_IDS.shoes],
      expectedOrderVersion: 1,
    }, { auditTool: 'get_return_exchange_options', now: baseTime });

    expect(orderRead.order.orderVersion).toBe('order-v1');
    expect(optionsRead.options.optionsByItem).toHaveLength(2);
    expect(optionsRead.options.policyVersion).toBe(POLICY_VERSION);
    const after = await repository.getWorkspace(actor, { now: baseTime });
    expect(after.order).toMatchObject({ orderVersion: before.order.orderVersion, existingReturns: [] });
    expect(after.auditEvents.map((event) => event.toolName)).toEqual(expect.arrayContaining([
      'get_order',
      'get_return_exchange_options',
    ]));
  });

  it('fails read paths closed when the persisted policy is no longer authoritative', async () => {
    const actor = principal('policy-read-guard');
    const staged = await stage(actor);
    await testState.db!
      .prepare('UPDATE return_policies SET rules_json = ? WHERE workspace_id = ? AND policy_version = ?')
      .bind('{}', actor.id, POLICY_VERSION)
      .run();

    await expect(repository.getWorkspace(actor, { now: baseTime })).rejects.toMatchObject({ code: 'POLICY_CHANGED' });
    await expect(repository.getOrder(actor, SYNTHETIC_ORDER_ID, {
      auditTool: 'get_order',
      now: baseTime,
    })).rejects.toMatchObject({ code: 'POLICY_CHANGED' });
    await expect(repository.getResolutionPlan(actor, staged.plan.planId, {
      auditTool: 'get_resolution_plan',
      now: baseTime,
    })).rejects.toMatchObject({ code: 'POLICY_CHANGED' });
    const successReadAudits = await testState.db!
      .prepare(`SELECT COUNT(*) AS count FROM resolution_audit_events
        WHERE workspace_id = ? AND tool_name IN ('get_order', 'get_resolution_plan') AND outcome = 'success'`)
      .bind(actor.id)
      .first<{ count: number }>();
    expect(Number(successReadAudits?.count)).toBe(0);
  });

  it('stages the exact hero plan as reviewable and not submitted', async () => {
    const actor = principal('stage-hero');
    const staged = await stage(actor);

    expect(staged.plan).toMatchObject({
      planVersion: 'plan-v1',
      status: 'staged',
      approvalStatus: 'pending',
      expectedOrderVersion: 'order-v1',
      policyVersion: POLICY_VERSION,
      totalRefund: '74.00',
      totalAdditionalCost: '0.00',
      blockedItems: [],
      requiresPageApproval: true,
      submitted: false,
      returnMethod: { methodId: 'qr-dropoff-free', fee: '0.00' },
    });
    expect(staged.plan.itemResolutions.map((item) => [item.itemId, item.resolvedOutcome])).toEqual([
      [ITEM_IDS.jacket, 'refund'],
      [ITEM_IDS.shoes, 'exchange'],
      [ITEM_IDS.coffee, 'keep'],
    ]);
    expect(staged.workspace.order.items.every((item) => item.returnStatus === 'none')).toBe(true);
  });

  it('approves and applies a valid subset plan while guarding the complete order snapshot', async () => {
    const actor = principal('subset-plan');
    const staged = await repository.stageResolutionPlan(actor, {
      orderId: SYNTHETIC_ORDER_ID,
      expectedOrderVersion: 1,
      intents: [{ itemId: ITEM_IDS.jacket, preferredOutcome: 'refund' }],
      preferredReturnMethod: 'any_free_method',
    }, { now: baseTime });

    expect(staged.plan.itemResolutions).toHaveLength(3);
    expect(staged.plan.itemResolutions.slice(1).map((item) => item.resolvedOutcome)).toEqual(['keep', 'keep']);
    expect(staged.plan.totalRefund).toBe('74.00');
    await approve(actor, staged.plan.planId);
    const applied = await repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'apply:subset:once',
    }, { now: new Date(baseTime.getTime() + 2_000) });

    expect(applied.workspace.order.existingReturns).toEqual([
      { itemId: ITEM_IDS.jacket, outcome: 'refund', status: 'refund_pending' },
    ]);
    expect(applied.workspace.order.items.find((item) => item.itemId === ITEM_IDS.shoes)).toMatchObject({
      itemVersion: 'item-v1',
      returnStatus: 'none',
    });
  });

  it('requires ordinary-page approval before apply', async () => {
    const actor = principal('approval-required');
    const staged = await stage(actor);
    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'apply:approval-required',
    }, { now: new Date(baseTime.getTime() + 2_000) })).rejects.toMatchObject({
      code: 'APPROVAL_REQUIRED',
      status: 409,
    });
    expect((await repository.getWorkspace(actor, { now: baseTime })).order.existingReturns).toEqual([]);
  });

  it('captures the approving shopper and applies the unchanged plan exactly once', async () => {
    const actor = principal('apply-once');
    const staged = await stage(actor);
    const fresh = calculateResolutionPlan(
      staged.workspace.order,
      getReturnExchangeOptions(staged.workspace.order, new Date(baseTime.getTime() + 1_000)),
      heroIntents,
      'any_free_method',
    );
    expect({
      itemResolutions: staged.plan.itemResolutions,
      returnMethod: staged.plan.returnMethod,
      totalRefund: staged.plan.totalRefund,
      totalAdditionalCost: staged.plan.totalAdditionalCost,
      fees: staged.plan.fees,
      blockedItems: staged.plan.blockedItems,
      exactDiff: staged.plan.exactDiff,
      summary: staged.plan.summary,
    }).toEqual(fresh);
    const approved = await approve(actor, staged.plan.planId);
    expect(approved.plan).toMatchObject({
      status: 'approved',
      approvalStatus: 'approved',
      approvedByMasked: 'Current signed-in shopper',
      planVersion: 'plan-v1',
    });
    expect(approved.plan.approvedAt).toBeTruthy();

    const applied = await repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'apply:hero:once',
    }, { now: new Date(baseTime.getTime() + 2_000) });
    expect(applied.result).toMatchObject({
      status: 'applied',
      orderVersionBefore: 'order-v1',
      orderVersionAfter: 'order-v2',
      refundPending: '$74.00',
      exchangeReserved: 'Stone · Size 9',
      dropOffMethod: 'Free QR drop-off',
      qrCodeReference: 'AAM-QR-2048',
      simulatedOnly: true,
    });
    expect(applied.workspace.order.existingReturns).toEqual([
      { itemId: ITEM_IDS.jacket, outcome: 'refund', status: 'refund_pending' },
      { itemId: ITEM_IDS.shoes, outcome: 'exchange', status: 'exchange_reserved' },
    ]);

    for (const key of ['apply:hero:once', 'apply:hero:different']) {
      await expect(repository.applyApprovedResolution(actor, {
        planId: staged.plan.planId,
        expectedPlanVersion: 1,
        idempotencyKey: key,
      }, { now: new Date(baseTime.getTime() + 3_000) })).rejects.toMatchObject({
        code: 'DUPLICATE_EXECUTION',
        status: 409,
      });
    }
    const executionCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_executions WHERE workspace_id = ? AND plan_id = ?')
      .bind(actor.id, staged.plan.planId)
      .first<{ count: number }>();
    expect(Number(executionCount?.count)).toBe(1);
  });

  it('allows only one winner under concurrent apply attempts', async () => {
    const actor = principal('concurrent-apply');
    const staged = await stage(actor);
    await approve(actor, staged.plan.planId);
    const attempts = await Promise.allSettled([
      repository.applyApprovedResolution(actor, {
        planId: staged.plan.planId,
        expectedPlanVersion: 1,
        idempotencyKey: 'apply:race:first',
      }, { now: new Date(baseTime.getTime() + 2_000) }),
      repository.applyApprovedResolution(actor, {
        planId: staged.plan.planId,
        expectedPlanVersion: 1,
        idempotencyKey: 'apply:race:second',
      }, { now: new Date(baseTime.getTime() + 2_000) }),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    const loser = attempts.find((attempt) => attempt.status === 'rejected');
    expect(loser).toMatchObject({ reason: { code: 'DUPLICATE_EXECUTION' } });

    const state = await repository.getWorkspace(actor, { now: new Date(baseTime.getTime() + 3_000) });
    expect(state.order.orderVersion).toBe('order-v2');
    const executions = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_executions WHERE workspace_id = ?')
      .bind(actor.id)
      .first<{ count: number }>();
    expect(Number(executions?.count)).toBe(1);
  });

  it('never applies a rejected plan', async () => {
    const actor = principal('reject-plan');
    const staged = await stage(actor);
    const rejected = await repository.decideResolutionPlan(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      decision: 'reject',
      reason: 'I changed my mind.',
    }, { now: new Date(baseTime.getTime() + 1_000) });
    expect(rejected.plan).toMatchObject({ status: 'rejected', approvalStatus: 'rejected', submitted: false });
    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'apply:rejected:plan',
    }, { now: new Date(baseTime.getTime() + 2_000) })).rejects.toMatchObject({ code: 'PLAN_REJECTED' });
    expect((await repository.getWorkspace(actor, { now: baseTime })).order.existingReturns).toEqual([]);
  });

  it('rejects an ordinary-page decision after the staged plan becomes stale', async () => {
    const actor = principal('reject-stale-plan');
    const staged = await stage(actor);
    await repository.makeOrderStale(actor, { idempotencyKey: 'decision-stale' }, {
      now: new Date(baseTime.getTime() + 1_000),
    });

    await expect(repository.decideResolutionPlan(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      decision: 'reject',
      reason: 'This stale proposal should not accept a new decision.',
    }, { now: new Date(baseTime.getTime() + 2_000) })).rejects.toMatchObject({ code: 'STALE_ORDER' });
  });

  it.each([
    ['expired', 'PLAN_EXPIRED'],
    ['stale-order', 'STALE_ORDER'],
    ['policy-change', 'POLICY_CHANGED'],
    ['policy-rules-change', 'POLICY_CHANGED'],
    ['new-policy-row', 'POLICY_CHANGED'],
    ['item-snapshot-change', 'STALE_ORDER'],
    ['plan-content-change', 'POLICY_CHANGED'],
    ['action-content-change', 'POLICY_CHANGED'],
    ['stale-plan-version', 'STALE_PLAN'],
  ])('rejects apply after %s with no partial business mutation', async (scenario, errorCode) => {
    const actor = principal(`guard-${scenario}`);
    const staged = await stage(actor);
    await approve(actor, staged.plan.planId);
    let applyAt = new Date(baseTime.getTime() + 2_000);

    if (scenario === 'expired') {
      applyAt = new Date(baseTime.getTime() + 16 * 60 * 1_000);
    } else if (scenario === 'stale-order') {
      await repository.makeOrderStale(actor, { idempotencyKey: 'stale:order:test' }, { now: applyAt });
    } else if (scenario === 'policy-change') {
      await testState.db!
        .prepare('DELETE FROM return_policies WHERE workspace_id = ? AND policy_version = ?')
        .bind(actor.id, POLICY_VERSION)
        .run();
    } else if (scenario === 'policy-rules-change') {
      await testState.db!
        .prepare('UPDATE return_policies SET rules_json = ? WHERE workspace_id = ? AND policy_version = ?')
        .bind('{}', actor.id, POLICY_VERSION)
        .run();
    } else if (scenario === 'new-policy-row') {
      await testState.db!
        .prepare(`INSERT INTO return_policies (workspace_id, policy_version, effective_at, rules_json)
          VALUES (?, 'aam-returns-policy-v2', ?, '{}')`)
        .bind(actor.id, new Date(baseTime.getTime() + 1_500).toISOString())
        .run();
    } else if (scenario === 'item-snapshot-change') {
      await testState.db!
        .prepare('UPDATE resolution_plans SET item_versions_json = ? WHERE workspace_id = ? AND plan_id = ?')
        .bind('{}', actor.id, staged.plan.planId)
        .run();
    } else if (scenario === 'plan-content-change') {
      await testState.db!
        .prepare('UPDATE resolution_plans SET total_refund_minor = 1 WHERE workspace_id = ? AND plan_id = ?')
        .bind(actor.id, staged.plan.planId)
        .run();
    } else if (scenario === 'action-content-change') {
      await testState.db!
        .prepare('UPDATE resolution_actions SET rationale = ? WHERE workspace_id = ? AND plan_id = ? AND item_id = ?')
        .bind('Tampered rationale.', actor.id, staged.plan.planId, ITEM_IDS.jacket)
        .run();
    } else {
      await testState.db!
        .prepare('UPDATE resolution_plans SET plan_version = 2 WHERE workspace_id = ? AND plan_id = ?')
        .bind(actor.id, staged.plan.planId)
        .run();
    }

    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: `apply:guard:${scenario}`,
    }, { now: applyAt })).rejects.toMatchObject({ code: errorCode });
    const itemState = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM order_items WHERE workspace_id = ? AND return_status != ?')
      .bind(actor.id, 'none')
      .first<{ count: number }>();
    const executionState = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_executions WHERE workspace_id = ?')
      .bind(actor.id)
      .first<{ count: number }>();
    expect(Number(itemState?.count)).toBe(0);
    expect(Number(executionState?.count)).toBe(0);
  });

  it('keeps audit sequences unique, ordered, and free of raw identity/contact values', async () => {
    const actor = principal('audit-sequence');
    await repository.getOrder(actor, SYNTHETIC_ORDER_ID, { auditTool: 'get_order', now: baseTime });
    const staged = await stage(actor);
    await approve(actor, staged.plan.planId);
    await repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'apply:audit:sequence',
    }, { now: new Date(baseTime.getTime() + 2_000) });
    const workspace = await repository.getWorkspace(actor, { now: new Date(baseTime.getTime() + 3_000) });
    const sequences = workspace.auditEvents.map((event) => event.sequence);
    expect(new Set(sequences).size).toBe(sequences.length);
    expect(sequences).toEqual([...sequences].sort((a, b) => b - a));
    expect(JSON.stringify(workspace.auditEvents)).not.toContain(`${actor.id}@example.test`);
    expect(workspace.auditEvents.map((event) => event.eventType)).toEqual(expect.arrayContaining([
      'order_read',
      'resolution_plan_staged',
      'resolution_plan_approved',
      'resolution_applied',
    ]));
  });

  it('resets the synthetic workspace idempotently for the same request key', async () => {
    const actor = principal('reset-idempotent');
    const staged = await stage(actor);
    expect(staged.workspace.plans).toHaveLength(1);
    const first = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'reset:same:request' }, { now: baseTime });
    const repeated = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'reset:same:request' }, { now: baseTime });
    expect(first).toMatchObject({ reset: true, workspace: { order: { orderVersion: 'order-v1' }, plans: [] } });
    expect(repeated).toMatchObject({ reset: true, repeated: true, workspace: { order: { orderVersion: 'order-v1' }, plans: [] } });
    const resetEvents = await testState.db!
      .prepare("SELECT COUNT(*) AS count FROM demo_events WHERE workspace_id = ? AND event_key = ? AND event_type = 'demo_reset'")
      .bind(actor.id, 'reset:reset:same:request')
      .first<{ count: number }>();
    expect(Number(resetEvents?.count)).toBe(1);
  });

  it('namespaces page-only demo idempotency keys by operation', async () => {
    const actor = principal('demo-key-namespace');
    await repository.makeOrderStale(actor, { idempotencyKey: 'shared-request-key' }, { now: baseTime });
    const reset = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'shared-request-key' }, {
      now: new Date(baseTime.getTime() + 1_000),
    });
    expect(reset).toMatchObject({ reset: true, workspace: { order: { orderVersion: 'order-v1' } } });
    expect(reset).not.toHaveProperty('repeated');
    const events = await testState.db!
      .prepare(`SELECT event_type FROM demo_events WHERE workspace_id = ? ORDER BY event_type`)
      .bind(actor.id)
      .all<{ event_type: string }>();
    expect(events.results.map((event) => event.event_type)).toEqual(['demo_reset', 'stale_plan_test']);
  });

  it('creates explicit indexes for tenant, plan, action, execution, and audit lookups', async () => {
    const actor = principal('index-proof');
    await repository.getWorkspace(actor, { now: baseTime });
    const indexes = await testState.db!
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name")
      .all<{ name: string }>();
    expect(indexes.results.map((row) => row.name)).toEqual(expect.arrayContaining([
      'idx_shopper_workspaces_user',
      'idx_orders_workspace_status',
      'idx_order_items_order',
      'idx_resolution_plans_status',
      'idx_resolution_actions_plan',
      'idx_resolution_executions_plan',
      'idx_resolution_executions_idempotency',
      'idx_resolution_audit_events_sequence',
    ]));
  });
});
