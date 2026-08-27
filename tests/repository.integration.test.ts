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

  it('resolves server-owned clinic memberships and enforces clinic roles', async () => {
    const owner = principal('clinic-owner');
    const auditor = principal('clinic-auditor');
    const staff = principal('clinic-intake-staff');
    const ownerSnapshot = await repository.getWorkspace(owner);
    expect(ownerSnapshot).toMatchObject({
      clinic: { id: owner.id, dataMode: 'synthetic_only', retentionDays: 30 },
      viewer: { role: 'owner' },
    });

    const createdAt = new Date().toISOString();
    await testState.db!.batch([
      testState.db!
        .prepare(`INSERT INTO clinic_memberships (clinic_id, actor_id, role, is_default, created_at)
          VALUES (?, ?, 'auditor', 1, ?)`)
        .bind(owner.id, auditor.id, createdAt),
      testState.db!
        .prepare(`INSERT INTO clinic_memberships (clinic_id, actor_id, role, is_default, created_at)
          VALUES (?, ?, 'intake_staff', 1, ?)`)
        .bind(owner.id, staff.id, createdAt),
    ]);

    const auditorSnapshot = await repository.getWorkspace(auditor);
    expect(auditorSnapshot).toMatchObject({
      clinic: { id: owner.id },
      viewer: { actorId: auditor.id, role: 'auditor', capabilities: ['read'] },
      summary: ownerSnapshot.summary,
    });
    await expect(
      repository.stageRecoveryPlan(auditor, {
        expectedQueueRevision: auditorSnapshot.queueRevision,
        idempotencyKey: 'auditor-stage-0001',
      }),
    ).rejects.toMatchObject({ code: 'insufficient_clinic_role', status: 403 });
    await expect(repository.resetDemoWorkspace(staff, { idempotencyKey: 'staff-reset-0001' })).rejects.toMatchObject({
      code: 'insufficient_clinic_role',
      status: 403,
    });

    const staffSnapshot = await repository.getWorkspace(staff);
    const staged = await repository.stageRecoveryPlan(staff, {
      expectedQueueRevision: staffSnapshot.queueRevision,
      idempotencyKey: 'staff-stage-0001',
    });
    expect(staged.batch.createdBy).toBe(staff.id);
    expect(staged.workspace.clinic.id).toBe(owner.id);
  });

  it('fails closed for non-synthetic clinic mode', async () => {
    const actor = principal('clinic-mode-boundary');
    await repository.getWorkspace(actor);
    await testState.db!
      .prepare("UPDATE clinics SET data_mode = 'production' WHERE id = ?")
      .bind(actor.id)
      .run();
    await expect(repository.getWorkspace(actor)).rejects.toMatchObject({
      code: 'clinic_data_mode_not_allowed',
      status: 403,
    });

    const orphan = principal('clinic-orphan-boundary');
    await testState.db!
      .prepare(`INSERT INTO clinics (id, name, data_mode, retention_days, created_by, created_at)
        VALUES (?, 'Existing production clinic', 'production', 30, 'operator', ?)`)
      .bind(orphan.id, new Date().toISOString())
      .run();
    await expect(repository.getWorkspace(orphan)).rejects.toMatchObject({
      code: 'clinic_membership_required',
      status: 403,
    });
    const latentMembership = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM clinic_memberships WHERE clinic_id = ? AND actor_id = ?')
      .bind(orphan.id, orphan.id)
      .first<{ count: number }>();
    expect(latentMembership?.count).toBe(0);
  });

  it('applies the configured event-history retention window per clinic', async () => {
    const actor = principal('clinic-retention');
    const now = new Date('2026-08-27T15:00:00.000Z');
    await repository.getWorkspace(actor, { now });
    await testState.db!.batch([
      testState.db!
        .prepare(`INSERT INTO audit_events
          (workspace_id, id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at)
          VALUES (?, 'expired-audit', 999, 'expired_test', ?, NULL, 'workspace', NULL, '{}', '2026-06-01T00:00:00.000Z')`)
        .bind(actor.id, actor.id),
      testState.db!
        .prepare(`INSERT INTO inbound_events
          (workspace_id, id, event_key, request_id, event_type, payload_json, created_at)
          VALUES (?, 'expired-inbound', 'expired-inbound-key', '*', 'expired_test', '{}', '2026-06-01T00:00:00.000Z')`)
        .bind(actor.id),
    ]);

    await repository.getWorkspace(actor, { now });
    const expiredAudit = await testState.db!
      .prepare("SELECT COUNT(*) AS count FROM audit_events WHERE workspace_id = ? AND id = 'expired-audit'")
      .bind(actor.id)
      .first<{ count: number }>();
    const expiredInbound = await testState.db!
      .prepare("SELECT COUNT(*) AS count FROM inbound_events WHERE workspace_id = ? AND id = 'expired-inbound'")
      .bind(actor.id)
      .first<{ count: number }>();
    expect(expiredAudit?.count).toBe(0);
    expect(expiredInbound?.count).toBe(0);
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

  it('rejects batches staged under a different policy version', async () => {
    const actor = principal('workspace-policy-version');
    const snapshot = await repository.getWorkspace(actor);
    const staged = await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      idempotencyKey: 'stage-policy-version-0001',
    });
    await testState.db!
      .prepare("UPDATE recovery_batches SET policy_version = 'legacy-policy' WHERE workspace_id = ? AND id = ?")
      .bind(actor.id, staged.batch.id)
      .run();
    await expect(repository.decideRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: staged.batch.version,
      decision: 'approve',
    })).rejects.toMatchObject({ code: 'stale_policy_version', status: 409 });
  });

  it('bounds retained recovery batches per synthetic clinic', async () => {
    const actor = principal('workspace-batch-capacity');
    const snapshot = await repository.getWorkspace(actor);
    const createdAt = new Date().toISOString();
    await testState.db!.batch(Array.from({ length: 64 }, (_, index) => testState.db!
      .prepare(`INSERT INTO recovery_batches
        (workspace_id, id, status, queue_revision, version, policy_version, stage_idempotency_key, created_by, created_at)
        VALUES (?, ?, 'rejected', ?, 1, 'intake-recovery-v1', ?, ?, ?)`)
      .bind(actor.id, `capacity-batch-${index}`, snapshot.queueRevision, `capacity-stage-${index}`, actor.id, createdAt)));

    await expect(repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      idempotencyKey: 'stage-over-capacity-0001',
    })).rejects.toMatchObject({ code: 'clinic_batch_limit_reached', status: 429 });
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
    const snapshot = await repository.getWorkspace(actor);
    await expect(repository.completeSyntheticInbound(actor, {
      requestId: 'IR-1047',
      eventKey: 'inbound-complete-0001',
    })).rejects.toMatchObject({ code: 'inbound_recovery_not_applied', status: 409 });
    await expect(repository.completeSyntheticInbound(actor, {
      requestId: 'IR-1047',
      eventKey: 'reset:reserved-inbound-key',
    })).rejects.toMatchObject({ code: 'reserved_inbound_event_key', status: 400 });
    const staged = await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      requestIds: ['IR-1047'],
      idempotencyKey: 'stage-inbound-eligible-0001',
    });
    const approved = await repository.decideRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: staged.batch.version,
      decision: 'approve',
    });
    await repository.applyRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: approved.batch.version,
      idempotencyKey: 'apply-inbound-eligible-0001',
    });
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

  it('commits only one inbound event and success audit under a race', async () => {
    const actor = principal('workspace-inbound-race');
    const snapshot = await repository.getWorkspace(actor);
    const staged = await repository.stageRecoveryPlan(actor, {
      expectedQueueRevision: snapshot.queueRevision,
      requestIds: ['IR-1047'],
      idempotencyKey: 'stage-inbound-race-0001',
    });
    const approved = await repository.decideRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: staged.batch.version,
      decision: 'approve',
    });
    await repository.applyRecoveryBatch(actor, {
      batchId: staged.batch.id,
      expectedBatchVersion: approved.batch.version,
      idempotencyKey: 'apply-inbound-race-0001',
    });

    const attempts = await Promise.allSettled([
      repository.completeSyntheticInbound(actor, { requestId: 'IR-1047', eventKey: 'inbound-race-key-0001' }),
      repository.completeSyntheticInbound(actor, { requestId: 'IR-1047', eventKey: 'inbound-race-key-0002' }),
    ]);
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    const inboundCount = await testState.db!
      .prepare("SELECT COUNT(*) AS count FROM inbound_events WHERE workspace_id = ? AND request_id = 'IR-1047' AND event_type = 'synthetic_intake_completed'")
      .bind(actor.id)
      .first<{ count: number }>();
    const auditCount = await testState.db!
      .prepare("SELECT COUNT(*) AS count FROM audit_events WHERE workspace_id = ? AND entity_id = 'IR-1047' AND event_type = 'synthetic_inbound_completed'")
      .bind(actor.id)
      .first<{ count: number }>();
    expect(inboundCount?.count).toBe(1);
    expect(auditCount?.count).toBe(1);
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

    await Promise.all(Array.from({ length: 4 }, () => repository.getWorkspace(actor, { auditTool: 'get_queue_summary' })));
    const concurrent = await repository.getWorkspace(actor);
    const concurrentSequences = concurrent.auditEvents.map((event) => event.sequence);
    expect(new Set(concurrentSequences).size).toBe(concurrentSequences.length);
  }, 15_000);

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
        'idx_inbound_events_retention',
        'idx_clinic_memberships_actor',
      ]),
    );
    const plan = await testState.db!
      .prepare("EXPLAIN QUERY PLAN SELECT * FROM intake_requests WHERE workspace_id = ? AND status = 'stalled' ORDER BY stalled_since")
      .bind(actor.id)
      .all<{ detail: string }>();
    expect(plan.results.some((row) => row.detail.includes('idx_intake_requests_queue'))).toBe(true);
  });
});
