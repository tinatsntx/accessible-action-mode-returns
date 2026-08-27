import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Principal } from '../lib/contracts';

const testState = vi.hoisted(() => ({ db: undefined as D1Database | undefined }));

vi.mock('@/db', () => ({
  getD1: () => {
    if (!testState.db) throw new Error('Test D1 is not ready.');
    return testState.db;
  },
}));

const repository = await import('../lib/repository');

function principal(id: string): Principal {
  return { id, email: `${id}@example.test`, displayName: id, localDevelopment: true };
}

describe('D1 workflow integration', () => {
  let miniflare: Miniflare;

  beforeAll(async () => {
    miniflare = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default { fetch() { return new Response("ok"); } }',
        compatibilityDate: '2026-05-22',
        d1Databases: { DB: 'intake-rescue-test-db' },
      }),
    );
    testState.db = await miniflare.getD1Database('DB');
  });

  afterAll(async () => {
    await miniflare.dispose();
  });

  it('seeds isolated synthetic workspaces and blocks cross-workspace batch access', async () => {
    const alpha = principal('workspace-alpha');
    const beta = principal('workspace-beta');
    const alphaSnapshot = await repository.getWorkspace(alpha);
    const betaSnapshot = await repository.getWorkspace(beta);
    expect(alphaSnapshot.summary).toMatchObject({ totalRequests: 6, stalledRequests: 4 });
    expect(betaSnapshot.summary).toMatchObject({ totalRequests: 6, stalledRequests: 4 });

    const staged = await repository.stageRecoveryPlan(alpha, {
      expectedQueueRevision: alphaSnapshot.queueRevision,
      idempotencyKey: 'stage-alpha-0001',
    });
    expect(staged.batch).toMatchObject({ status: 'draft', proposedCount: 3, blockedCount: 1 });
    await expect(repository.inspectRecoveryBatch(beta, staged.batch.id)).rejects.toMatchObject({
      code: 'batch_not_found',
      status: 404,
    });
    expect((await repository.getWorkspace(beta)).batches).toHaveLength(0);
  });

  it('rejects stale queue revisions and duplicate staging keys', async () => {
    const actor = principal('workspace-stage-conflicts');
    const snapshot = await repository.getWorkspace(actor);
    await expect(
      repository.stageRecoveryPlan(actor, {
        expectedQueueRevision: 'q1-stale',
        idempotencyKey: 'stage-stale-0001',
      }),
    ).rejects.toMatchObject({ code: 'stale_queue_revision', status: 409 });

    await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      idempotencyKey: 'stage-duplicate-0001',
    });
    await expect(
      repository.stageRecoveryPlan(actor, {
        expectedQueueRevision: snapshot.queueRevision,
        idempotencyKey: 'stage-duplicate-0001',
      }),
    ).rejects.toMatchObject({ code: 'duplicate_stage_request', status: 409 });
  });

  it('requires attributable approval and applies an unchanged batch exactly once', async () => {
    const actor = principal('workspace-approved-apply');
    const snapshot = await repository.getWorkspace(actor);
    const staged = await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      idempotencyKey: 'stage-approved-0001',
    });
    await expect(
      repository.applyRecoveryBatch(actor, {
        batchId: staged.batch.id,
        expectedBatchVersion: staged.batch.version,
        idempotencyKey: 'apply-before-approval',
      }),
    ).rejects.toMatchObject({ code: 'batch_not_approved', status: 409 });

    const approved = await repository.decideRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: staged.batch.version,
      decision: 'approve',
    });
    expect(approved.batch).toMatchObject({ status: 'approved', version: 2, approvedBy: actor.id });

    const applied = await repository.applyRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: approved.batch.version,
      idempotencyKey: 'apply-approved-0001',
    });
    expect(applied).toMatchObject({ appliedActions: 3 });
    expect(applied.batch).toMatchObject({ status: 'applied', version: 3 });
    expect(applied.workspace.summary).toMatchObject({ stalledRequests: 3, waitingOnStaff: 2 });
    await expect(
      repository.applyRecoveryBatch(actor, {
        batchId: staged.batch.id,
        expectedBatchVersion: approved.batch.version,
        idempotencyKey: 'apply-approved-0001',
      }),
    ).rejects.toMatchObject({ code: 'duplicate_batch_application', status: 409 });
  });

  it('records rejection once and rejects stale or repeated decisions', async () => {
    const actor = principal('workspace-rejection');
    const snapshot = await repository.getWorkspace(actor);
    const staged = await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      idempotencyKey: 'stage-rejection-0001',
    });
    await expect(
      repository.decideRecoveryBatch(actor, {
        batchId: staged.batch.id,
        expectedBatchVersion: 99,
        decision: 'approve',
      }),
    ).rejects.toMatchObject({ code: 'stale_batch_version', status: 409 });

    const rejected = await repository.decideRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: 1,
      decision: 'reject',
      reason: 'Reviewer wants a direct call instead.',
    });
    expect(rejected.batch).toMatchObject({
      status: 'rejected',
      rejectedBy: actor.id,
      rejectionReason: 'Reviewer wants a direct call instead.',
    });
    await expect(
      repository.decideRecoveryBatch(actor, {
        batchId: staged.batch.id,
        expectedBatchVersion: 1,
        decision: 'approve',
      }),
    ).rejects.toMatchObject({ code: 'batch_already_decided', status: 409 });
  });

  it('completes one inbound transition idempotently and resets the deterministic demo', async () => {
    const actor = principal('workspace-inbound-reset');
    await repository.getWorkspace(actor);
    const completed = await repository.completeSyntheticInbound(actor, {
      requestId: 'IR-1047',
      eventKey: 'inbound-complete-0001',
    });
    expect(completed).toMatchObject({ requestId: 'IR-1047', status: 'ready_for_staff_review' });
    expect(completed.workspace.summary.readyForStaffReview).toBe(2);
    await expect(
      repository.completeSyntheticInbound(actor, {
        requestId: 'IR-1047',
        eventKey: 'inbound-complete-0001',
      }),
    ).rejects.toMatchObject({ code: 'duplicate_inbound_event', status: 409 });

    const reset = await repository.resetDemoWorkspace(actor, { idempotencyKey: 'reset-demo-0001' });
    expect(reset.workspace.summary).toMatchObject({ totalRequests: 6, stalledRequests: 4, readyForStaffReview: 1 });
    expect(reset.workspace.batches).toHaveLength(0);
    await expect(
      repository.resetDemoWorkspace(actor, { idempotencyKey: 'reset-demo-0001' }),
    ).rejects.toMatchObject({ code: 'duplicate_reset_request', status: 409 });
  });

  it('keeps an ordered durable audit timeline', async () => {
    const actor = principal('workspace-audit-order');
    await repository.getWorkspace(actor, { auditTool: 'get_queue_summary' });
    const snapshot = await repository.getWorkspace(actor);
    const sequences = snapshot.auditEvents.map((event) => event.sequence);
    expect(sequences).toEqual([...sequences].sort((a, b) => b - a));
    expect(new Set(sequences).size).toBe(sequences.length);
    expect(snapshot.auditEvents.map((event) => event.eventType)).toEqual(
      expect.arrayContaining(['workspace_seeded', 'queue_read']),
    );
  });

  it('creates the planned indexes and uses the queue index', async () => {
    const actor = principal('workspace-query-plan');
    await repository.getWorkspace(actor);
    const indexes = await testState.db!
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name")
      .all<{ name: string }>();
    expect(indexes.results.map((row) => row.name)).toEqual(
      expect.arrayContaining([
        'idx_intake_requests_queue',
        'idx_recovery_batches_status',
        'idx_audit_events_created',
        'idx_recovery_actions_idempotency',
        'idx_inbound_events_key',
      ]),
    );
    const plan = await testState.db!
      .prepare("EXPLAIN QUERY PLAN SELECT * FROM intake_requests WHERE workspace_id = ? AND status = 'stalled' ORDER BY stalled_since")
      .bind(actor.id)
      .all<{ detail: string }>();
    expect(plan.results.some((row) => row.detail.includes('idx_intake_requests_queue'))).toBe(true);
  });
});
