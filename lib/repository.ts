import { getD1 } from '@/db';
import { runtimeSchemaStatements } from '@/db/runtime-schema';
import type {
  ActionStatus,
  AuditEvent,
  BatchStatus,
  ClinicRole,
  IntakeRequest,
  Principal,
  QueueSummary,
  RecoveryAction,
  RecoveryActionType,
  RecoveryBatch,
  RequestStatus,
  WorkspaceSnapshot,
} from './contracts';
import { capabilitiesForRole, isClinicRole, requireClinicCapability } from './authorization';
import { WorkflowError } from './errors';
import { evaluateRecoveryPolicy, POLICY_VERSION, STALL_THRESHOLD_HOURS } from './policy';

type RequestRow = {
  id: string;
  status: RequestStatus;
  missing_step: string | null;
  stalled_since: string | null;
  last_outreach_at: string | null;
  outreach_count: number;
  version: number;
  created_at: string;
  updated_at: string;
};

type BatchRow = {
  id: string;
  status: BatchStatus;
  queue_revision: string;
  version: number;
  policy_version: string;
  created_by: string;
  approved_by: string | null;
  rejected_by: string | null;
  rejection_reason: string | null;
  created_at: string;
  approved_at: string | null;
  rejected_at: string | null;
  applied_at: string | null;
  applied_idempotency_key?: string | null;
};

type ActionRow = {
  id: string;
  batch_id: string;
  request_id: string;
  request_version: number;
  policy_version: string;
  rule_id: string;
  action_type: RecoveryActionType | null;
  rationale: string;
  blocked_reason: string | null;
  preview: string | null;
  status: ActionStatus;
  created_at: string;
  applied_at: string | null;
};

type AuditRow = {
  id: string;
  sequence: number;
  event_type: string;
  actor_id: string;
  tool_name: string | null;
  entity_type: string;
  entity_id: string | null;
  details_json: string;
  created_at: string;
};

type AuditInput = {
  eventType: string;
  actorId: string;
  toolName?: string | null;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  createdAt: string;
};

type ClinicAccess = {
  clinicId: string;
  clinicName: string;
  dataMode: 'synthetic_only';
  retentionDays: number;
  role: ClinicRole;
};

type ClinicAccessRow = {
  clinic_id: string;
  clinic_name: string;
  data_mode: string;
  retention_days: number;
  role: string;
};

const MAX_BATCHES_PER_CLINIC = 64;

let schemaReady: Promise<void> | null = null;

function isoFromHoursAgo(now: Date, hours: number) {
  return new Date(now.getTime() - hours * 3_600_000).toISOString();
}

function seedRequests(now: Date) {
  const createdAt = now.toISOString();
  return [
    { id: 'IR-1042', status: 'stalled', missingStep: 'Registration form', stalledHours: 72, outreachHours: 26, outreachCount: 1 },
    { id: 'IR-1047', status: 'stalled', missingStep: 'Insurance images', stalledHours: 61, outreachHours: null, outreachCount: 0 },
    { id: 'IR-1051', status: 'stalled', missingStep: 'Consent signature', stalledHours: 49, outreachHours: 25, outreachCount: 1 },
    { id: 'IR-1058', status: 'stalled', missingStep: 'Scheduling preferences', stalledHours: 43, outreachHours: null, outreachCount: 0 },
    { id: 'IR-1062', status: 'ready_for_staff_review', missingStep: null, stalledHours: null, outreachHours: 18, outreachCount: 1 },
    { id: 'IR-1064', status: 'waiting_on_staff', missingStep: 'Coverage exception', stalledHours: null, outreachHours: null, outreachCount: 0 },
  ].map((request) => ({
    id: request.id,
    status: request.status as RequestStatus,
    missingStep: request.missingStep,
    stalledSince: request.stalledHours === null ? null : isoFromHoursAgo(now, request.stalledHours),
    lastOutreachAt: request.outreachHours === null ? null : isoFromHoursAgo(now, request.outreachHours),
    outreachCount: request.outreachCount,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  }));
}

function hoursAgoLabel(now: Date, timestamp: string | null) {
  if (!timestamp) return 'No outreach recorded';
  const hours = Math.max(0, Math.floor((now.getTime() - new Date(timestamp).getTime()) / 3_600_000));
  return `Simulated reminder recorded ${hours}h ago`;
}

function hydrateRequest(row: RequestRow, now: Date): IntakeRequest {
  const ageHours = row.stalled_since
    ? Math.max(0, Math.floor((now.getTime() - new Date(row.stalled_since).getTime()) / 3_600_000))
    : null;
  const base: IntakeRequest = {
    id: row.id,
    status: row.status,
    missingStep: row.missing_step,
    stalledSince: row.stalled_since,
    ageHours,
    lastOutreachAt: row.last_outreach_at,
    lastOutreach: hoursAgoLabel(now, row.last_outreach_at),
    outreachCount: row.outreach_count,
    nextAllowedAction: '',
    version: row.version,
    updatedAt: row.updated_at,
  };
  return { ...base, nextAllowedAction: evaluateRecoveryPolicy(base, now).nextAllowedAction };
}

function queueRevision(requests: IntakeRequest[]) {
  const versionSum = requests.reduce((sum, request) => sum + request.version, 0);
  const maxVersion = requests.reduce((max, request) => Math.max(max, request.version), 0);
  return `q1-${requests.length}-${versionSum}-${maxVersion}`;
}

function summarize(requests: IntakeRequest[]): QueueSummary {
  const stalled = requests.filter((request) => request.status === 'stalled');
  return {
    totalRequests: requests.length,
    stalledRequests: stalled.length,
    readyForStaffReview: requests.filter((request) => request.status === 'ready_for_staff_review').length,
    waitingOnStaff: requests.filter((request) => request.status === 'waiting_on_staff').length,
    oldestStalledHours: stalled.reduce((max, request) => Math.max(max, request.ageHours ?? 0), 0),
    thresholdHours: STALL_THRESHOLD_HOURS,
    dataClassification: 'synthetic_demo_data',
  };
}

function hydrateAction(row: ActionRow): RecoveryAction {
  return {
    id: row.id,
    requestId: row.request_id,
    requestVersion: row.request_version,
    policyVersion: row.policy_version,
    ruleId: row.rule_id,
    actionType: row.action_type,
    rationale: row.rationale,
    blockedReason: row.blocked_reason,
    preview: row.preview,
    status: row.status,
    createdAt: row.created_at,
    appliedAt: row.applied_at,
  };
}

function hydrateBatch(row: BatchRow, actions: RecoveryAction[]): RecoveryBatch {
  return {
    id: row.id,
    status: row.status,
    queueRevision: row.queue_revision,
    version: row.version,
    policyVersion: row.policy_version,
    createdBy: row.created_by,
    approvedBy: row.approved_by,
    rejectedBy: row.rejected_by,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
    rejectedAt: row.rejected_at,
    appliedAt: row.applied_at,
    actions,
    proposedCount: actions.filter((action) => action.status === 'proposed' || action.status === 'applied').length,
    blockedCount: actions.filter((action) => action.status === 'blocked').length,
  };
}

function hydrateAudit(row: AuditRow): AuditEvent {
  let details: Record<string, unknown> = {};
  try {
    details = JSON.parse(row.details_json) as Record<string, unknown>;
  } catch {
    details = { note: 'Audit details were unavailable.' };
  }
  return {
    id: row.id,
    sequence: row.sequence,
    eventType: row.event_type,
    actorId: row.actor_id,
    toolName: row.tool_name,
    entityType: row.entity_type,
    entityId: row.entity_id,
    details,
    createdAt: row.created_at,
  };
}

async function ensureSchema(db: D1Database) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.batch(runtimeSchemaStatements.map((statement) => db.prepare(statement)));
      await db.prepare('PRAGMA optimize').run();
    })();
  }
  await schemaReady;
}

async function nextAuditSequence(db: D1Database, workspaceId: string, count = 1) {
  const row = await db
    .prepare(`INSERT INTO audit_sequences (workspace_id, last_sequence)
      VALUES (?, (SELECT COALESCE(MAX(sequence), 0) + ? FROM audit_events WHERE workspace_id = ?))
      ON CONFLICT(workspace_id) DO UPDATE SET last_sequence = last_sequence + ?
      RETURNING last_sequence - ? + 1 AS first_sequence`)
    .bind(workspaceId, count, workspaceId, count, count)
    .first<{ first_sequence: number }>();
  if (!row) throw new Error('Could not allocate an audit sequence.');
  return Number(row.first_sequence);
}

function auditStatement(db: D1Database, workspaceId: string, sequence: number, input: AuditInput) {
  return db
    .prepare(`INSERT INTO audit_events
      (workspace_id, id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`) 
    .bind(
      workspaceId,
      crypto.randomUUID(),
      sequence,
      input.eventType,
      input.actorId,
      input.toolName ?? null,
      input.entityType,
      input.entityId ?? null,
      JSON.stringify(input.details ?? {}),
      input.createdAt,
    );
}

function mutationGuard(
  db: D1Database,
  workspaceId: string,
  createdAt: string,
  conditionSql: string,
  conditionBindings: unknown[],
) {
  const id = crypto.randomUUID();
  return {
    acquire: db
      .prepare(`INSERT INTO workflow_mutation_guards (id, workspace_id, passed, created_at)
        VALUES (?, ?, CASE WHEN (${conditionSql}) THEN 1 ELSE 0 END, ?)`)
      .bind(id, workspaceId, ...conditionBindings, createdAt),
    release: db.prepare('DELETE FROM workflow_mutation_guards WHERE id = ? AND workspace_id = ?').bind(id, workspaceId),
  };
}

function isMutationGuardFailure(error: unknown) {
  return error instanceof Error && /workflow_mutation_guards_passed_check|CHECK constraint failed/i.test(error.message);
}

function seedStatements(db: D1Database, workspaceId: string, now: Date) {
  return seedRequests(now).map((request) =>
    db
      .prepare(`INSERT INTO intake_requests
        (workspace_id, id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`) 
      .bind(
        workspaceId,
        request.id,
        request.status,
        request.missingStep,
        request.stalledSince,
        request.lastOutreachAt,
        request.outreachCount,
        request.version,
        request.createdAt,
        request.updatedAt,
      ),
  );
}

async function resolveClinicAccess(db: D1Database, principal: Principal, now: Date): Promise<ClinicAccess> {
  const readMembership = () => db
    .prepare(`SELECT c.id AS clinic_id, c.name AS clinic_name, c.data_mode, c.retention_days, m.role
      FROM clinic_memberships m
      INNER JOIN clinics c ON c.id = m.clinic_id
      WHERE m.actor_id = ?
      ORDER BY m.is_default DESC, m.created_at ASC, c.id ASC
      LIMIT 1`)
    .bind(principal.id)
    .first<ClinicAccessRow>();

  let row = await readMembership();
  if (!row) {
    const existingClinic = await db
      .prepare('SELECT id FROM clinics WHERE id = ?')
      .bind(principal.id)
      .first<{ id: string }>();
    if (existingClinic) {
      throw new WorkflowError(403, 'clinic_membership_required', 'A valid clinic membership is required.');
    }
    const createdAt = now.toISOString();
    await db.batch([
      db
        .prepare(`INSERT OR IGNORE INTO clinics
          (id, name, data_mode, retention_days, created_by, created_at)
          VALUES (?, 'Synthetic Intake Clinic', 'synthetic_only', 30, ?, ?)`)
        .bind(principal.id, principal.id, createdAt),
      db
        .prepare(`INSERT OR IGNORE INTO clinic_memberships
          (clinic_id, actor_id, role, is_default, created_at)
          VALUES (?, ?, 'owner', 1, ?)`)
        .bind(principal.id, principal.id, createdAt),
    ]);
    row = await readMembership();
  }

  if (!row || !isClinicRole(row.role)) {
    throw new WorkflowError(403, 'clinic_membership_required', 'A valid clinic membership is required.');
  }
  if (row.data_mode !== 'synthetic_only') {
    throw new WorkflowError(403, 'clinic_data_mode_not_allowed', 'This build accepts synthetic clinic data only.');
  }
  if (!Number.isInteger(row.retention_days) || row.retention_days < 1 || row.retention_days > 365) {
    throw new WorkflowError(500, 'invalid_retention_policy', 'The clinic retention policy is invalid.');
  }

  return {
    clinicId: row.clinic_id,
    clinicName: row.clinic_name,
    dataMode: 'synthetic_only',
    retentionDays: row.retention_days,
    role: row.role,
  };
}

async function applyRetentionPolicy(db: D1Database, access: ClinicAccess, now: Date) {
  const cutoff = new Date(now.getTime() - access.retentionDays * 86_400_000).toISOString();
  await db.batch([
    db.prepare('DELETE FROM audit_events WHERE workspace_id = ? AND created_at < ?').bind(access.clinicId, cutoff),
    db.prepare('DELETE FROM inbound_events WHERE workspace_id = ? AND created_at < ?').bind(access.clinicId, cutoff),
  ]);
}

async function ensureWorkspace(db: D1Database, workspaceId: string, actorId: string, now: Date) {
  const count = await db
    .prepare('SELECT COUNT(*) AS count FROM intake_requests WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ count: number }>();
  if (Number(count?.count ?? 0) > 0) return;

  const sequence = await nextAuditSequence(db, workspaceId);
  try {
    await db.batch([
      ...seedStatements(db, workspaceId, now),
      auditStatement(db, workspaceId, sequence, {
        eventType: 'workspace_seeded',
        actorId,
        entityType: 'workspace',
        details: { records: 6, dataClassification: 'synthetic_demo_data', clinicId: workspaceId },
        createdAt: now.toISOString(),
      }),
    ]);
  } catch (error) {
    const after = await db
      .prepare('SELECT COUNT(*) AS count FROM intake_requests WHERE workspace_id = ?')
      .bind(workspaceId)
      .first<{ count: number }>();
    if (Number(after?.count ?? 0) === 0) throw error;
  }
}

async function requestRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at
      FROM intake_requests WHERE workspace_id = ?
      ORDER BY CASE status WHEN 'stalled' THEN 0 WHEN 'ready_for_staff_review' THEN 1 ELSE 2 END,
        stalled_since ASC, id ASC`)
    .bind(workspaceId)
    .all<RequestRow>();
  return result.results;
}

async function batchRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT id, status, queue_revision, version, policy_version, created_by, approved_by, rejected_by,
        rejection_reason, created_at, approved_at, rejected_at, applied_at, applied_idempotency_key
      FROM recovery_batches WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 8`)
    .bind(workspaceId)
    .all<BatchRow>();
  return result.results;
}

async function actionRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT id, batch_id, request_id, request_version, policy_version, rule_id, action_type,
        rationale, blocked_reason, preview, status, created_at, applied_at
      FROM recovery_actions WHERE workspace_id = ? AND batch_id IN (
        SELECT id FROM recovery_batches WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 8
      ) ORDER BY created_at ASC, request_id ASC`)
    .bind(workspaceId, workspaceId)
    .all<ActionRow>();
  return result.results;
}

async function auditRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT id, sequence, event_type, actor_id, tool_name, entity_type, entity_id, details_json, created_at
      FROM audit_events WHERE workspace_id = ? ORDER BY sequence DESC LIMIT 60`)
    .bind(workspaceId)
    .all<AuditRow>();
  return result.results;
}

async function snapshotFromDb(db: D1Database, principal: Principal, access: ClinicAccess, now: Date): Promise<WorkspaceSnapshot> {
  const [rawRequests, rawBatches, rawActions, rawAudit] = await Promise.all([
    requestRows(db, access.clinicId),
    batchRows(db, access.clinicId),
    actionRows(db, access.clinicId),
    auditRows(db, access.clinicId),
  ]);
  const requests = rawRequests.map((row) => hydrateRequest(row, now));
  const actions = rawActions.map(hydrateAction);
  return {
    clinic: {
      id: access.clinicId,
      name: access.clinicName,
      dataMode: access.dataMode,
      retentionDays: access.retentionDays,
    },
    viewer: {
      actorId: principal.id,
      displayName: principal.displayName,
      email: principal.email,
      localDevelopment: principal.localDevelopment,
      role: access.role,
      capabilities: capabilitiesForRole(access.role),
    },
    queueRevision: queueRevision(requests),
    summary: summarize(requests),
    requests,
    batches: rawBatches.map((batch) => hydrateBatch(batch, actions.filter((action) => rawActions.find((row) => row.id === action.id)?.batch_id === batch.id))),
    auditEvents: rawAudit.map(hydrateAudit),
    generatedAt: now.toISOString(),
    readOnly: true,
  };
}

async function readyRepository(principal: Principal, now: Date) {
  const db = getD1();
  await ensureSchema(db);
  const access = await resolveClinicAccess(db, principal, now);
  requireClinicCapability(access.role, 'read');
  await applyRetentionPolicy(db, access, now);
  await ensureWorkspace(db, access.clinicId, principal.id, now);
  return { db, access };
}

export async function getWorkspace(principal: Principal, options?: { auditTool?: string | null; now?: Date }) {
  const now = options?.now ?? new Date();
  const { db, access } = await readyRepository(principal, now);
  if (options?.auditTool) {
    const current = await snapshotFromDb(db, principal, access, now);
    const sequence = await nextAuditSequence(db, access.clinicId);
    await auditStatement(db, access.clinicId, sequence, {
      eventType: 'queue_read',
      actorId: principal.id,
      toolName: options.auditTool,
      entityType: 'queue',
      entityId: current.queueRevision,
      details: { stalledRequests: current.summary.stalledRequests, queueRevision: current.queueRevision },
      createdAt: now.toISOString(),
    }).run();
  }
  return snapshotFromDb(db, principal, access, now);
}

export async function recordRejectedOperation(
  principal: Principal,
  input: { operation: string; code: string; entityId?: string | null; toolName?: string | null },
) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  const sequence = await nextAuditSequence(db, access.clinicId);
  await auditStatement(db, access.clinicId, sequence, {
    eventType: 'workflow_rejected',
    actorId: principal.id,
    toolName: input.toolName ?? null,
    entityType: input.entityId ? 'workflow_entity' : 'workspace',
    entityId: input.entityId ?? null,
    details: { operation: input.operation, code: input.code },
    createdAt: now.toISOString(),
  }).run();
}

async function ownedBatch(db: D1Database, workspaceId: string, batchId: string) {
  const row = await db
    .prepare(`SELECT id, status, queue_revision, version, policy_version, created_by, approved_by, rejected_by,
        rejection_reason, created_at, approved_at, rejected_at, applied_at, applied_idempotency_key
      FROM recovery_batches WHERE workspace_id = ? AND id = ?`)
    .bind(workspaceId, batchId)
    .first<BatchRow>();
  if (!row) throw new WorkflowError(404, 'batch_not_found', 'The recovery batch was not found in this workspace.');
  const actionsResult = await db
    .prepare(`SELECT id, batch_id, request_id, request_version, policy_version, rule_id, action_type,
        rationale, blocked_reason, preview, status, created_at, applied_at
      FROM recovery_actions WHERE workspace_id = ? AND batch_id = ? ORDER BY request_id ASC`)
    .bind(workspaceId, batchId)
    .all<ActionRow>();
  return { row, batch: hydrateBatch(row, actionsResult.results.map(hydrateAction)) };
}

export async function inspectRecoveryBatch(principal: Principal, batchId: string, auditTool = 'get_recovery_batch') {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  const { batch } = await ownedBatch(db, access.clinicId, batchId);
  const sequence = await nextAuditSequence(db, access.clinicId);
  await auditStatement(db, access.clinicId, sequence, {
    eventType: 'batch_read',
    actorId: principal.id,
    toolName: auditTool,
    entityType: 'recovery_batch',
    entityId: batchId,
    details: { status: batch.status, version: batch.version },
    createdAt: now.toISOString(),
  }).run();
  return { batch, workspace: await snapshotFromDb(db, principal, access, now) };
}

export async function stageRecoveryPlan(
  principal: Principal,
  input: { expectedQueueRevision: string; requestIds?: string[]; idempotencyKey: string },
) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  requireClinicCapability(access.role, 'stage');
  const batchCount = await db
    .prepare('SELECT COUNT(*) AS count FROM recovery_batches WHERE workspace_id = ?')
    .bind(access.clinicId)
    .first<{ count: number }>();
  if (Number(batchCount?.count ?? 0) >= MAX_BATCHES_PER_CLINIC) {
    throw new WorkflowError(429, 'clinic_batch_limit_reached', 'This synthetic clinic reached its 64-batch history limit. An owner must reset the demo before staging another plan.');
  }
  const existing = await db
    .prepare('SELECT id FROM recovery_batches WHERE workspace_id = ? AND stage_idempotency_key = ?')
    .bind(access.clinicId, input.idempotencyKey)
    .first<{ id: string }>();
  if (existing) {
    throw new WorkflowError(409, 'duplicate_stage_request', 'This recovery plan was already staged.', { batchId: existing.id });
  }

  const snapshot = await snapshotFromDb(db, principal, access, now);
  if (snapshot.queueRevision !== input.expectedQueueRevision) {
    throw new WorkflowError(409, 'stale_queue_revision', 'The queue changed before the plan was staged.', {
      expected: input.expectedQueueRevision,
      current: snapshot.queueRevision,
    });
  }

  const requested = input.requestIds?.length
    ? input.requestIds.map((id) => snapshot.requests.find((request) => request.id === id))
    : snapshot.requests.filter((request) => request.status === 'stalled');
  if (requested.some((request) => !request)) {
    throw new WorkflowError(404, 'request_not_found', 'At least one requested record is not in this workspace.');
  }
  const requests = requested.filter((request): request is IntakeRequest => Boolean(request));
  if (requests.length === 0) {
    throw new WorkflowError(422, 'no_requests_selected', 'No requests were selected for recovery staging.');
  }

  const batchId = `RB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const createdAt = now.toISOString();
  const decisions = requests.map((request) => ({ request, decision: evaluateRecoveryPolicy(request, now) }));
  const expectedVersionSum = snapshot.requests.reduce((sum, request) => sum + request.version, 0);
  const expectedMaxVersion = snapshot.requests.reduce((max, request) => Math.max(max, request.version), 0);
  const guard = mutationGuard(
    db,
    access.clinicId,
    createdAt,
    `NOT EXISTS (
        SELECT 1 FROM recovery_batches WHERE workspace_id = ? AND stage_idempotency_key = ?
      )
      AND (SELECT COUNT(*) FROM recovery_batches WHERE workspace_id = ?) < ?
      AND (SELECT COUNT(*) FROM intake_requests WHERE workspace_id = ?) = ?
      AND (SELECT COALESCE(SUM(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?
      AND (SELECT COALESCE(MAX(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?`,
    [
      access.clinicId,
      input.idempotencyKey,
      access.clinicId,
      MAX_BATCHES_PER_CLINIC,
      access.clinicId,
      snapshot.requests.length,
      access.clinicId,
      expectedVersionSum,
      access.clinicId,
      expectedMaxVersion,
    ],
  );
  const sequence = await nextAuditSequence(db, access.clinicId);
  try {
    await db.batch([
      guard.acquire,
      db
        .prepare(`INSERT INTO recovery_batches
          (workspace_id, id, status, queue_revision, version, policy_version, stage_idempotency_key, created_by, created_at)
          VALUES (?, ?, 'draft', ?, 1, ?, ?, ?, ?)`)
        .bind(access.clinicId, batchId, snapshot.queueRevision, POLICY_VERSION, input.idempotencyKey, principal.id, createdAt),
      ...decisions.map(({ request, decision }) =>
        db
          .prepare(`INSERT INTO recovery_actions
            (workspace_id, id, batch_id, request_id, request_version, policy_version, rule_id, action_type,
              rationale, blocked_reason, preview, status, idempotency_key, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(
            access.clinicId,
            crypto.randomUUID(),
            batchId,
            request.id,
            request.version,
            decision.policyVersion,
            decision.ruleId,
            decision.action,
            decision.rationale,
            decision.blockedReason,
            decision.preview,
            decision.allowed ? 'proposed' : 'blocked',
            `${input.idempotencyKey}:${request.id}`,
            createdAt,
          ),
      ),
      auditStatement(db, access.clinicId, sequence, {
        eventType: 'recovery_plan_staged',
        actorId: principal.id,
        toolName: 'stage_recovery_plan',
        entityType: 'recovery_batch',
        entityId: batchId,
        details: {
          queueRevision: snapshot.queueRevision,
          proposed: decisions.filter(({ decision }) => decision.allowed).length,
          blocked: decisions.filter(({ decision }) => !decision.allowed).length,
        },
        createdAt,
      }),
      guard.release,
    ]);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      throw new WorkflowError(409, 'stage_conflict', 'The queue, idempotency state, or clinic batch capacity changed before staging completed.');
    }
    throw error;
  }
  const { batch } = await ownedBatch(db, access.clinicId, batchId);
  return { batch, workspace: await snapshotFromDb(db, principal, access, now) };
}

async function validateDraftStillCurrent(
  db: D1Database,
  principal: Principal,
  access: ClinicAccess,
  batch: RecoveryBatch,
  now: Date,
) {
  if (batch.policyVersion !== POLICY_VERSION || batch.actions.some((action) => action.policyVersion !== POLICY_VERSION)) {
    throw new WorkflowError(409, 'stale_policy_version', 'The recovery policy changed after this batch was staged. Stage a new plan before approval or apply.', {
      stagedPolicyVersion: batch.policyVersion,
      currentPolicyVersion: POLICY_VERSION,
    });
  }
  const snapshot = await snapshotFromDb(db, principal, access, now);
  if (snapshot.queueRevision !== batch.queueRevision) {
    throw new WorkflowError(409, 'stale_recovery_batch', 'The queue changed after this batch was staged.', {
      stagedRevision: batch.queueRevision,
      currentRevision: snapshot.queueRevision,
    });
  }
  for (const action of batch.actions) {
    const request = snapshot.requests.find((candidate) => candidate.id === action.requestId);
    if (!request || request.version !== action.requestVersion) {
      throw new WorkflowError(409, 'stale_request_version', `Request ${action.requestId} changed after staging.`);
    }
    const decision = evaluateRecoveryPolicy(request, now);
    if (decision.ruleId !== action.ruleId || decision.action !== action.actionType || decision.allowed !== (action.status === 'proposed')) {
      throw new WorkflowError(409, 'policy_result_changed', `Policy no longer permits the staged result for ${action.requestId}.`);
    }
  }
  return snapshot;
}

export async function decideRecoveryBatch(
  principal: Principal,
  input: { batchId: string; expectedBatchVersion: number; decision: 'approve' | 'reject'; reason?: string },
) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  requireClinicCapability(access.role, 'decide');
  const { batch } = await ownedBatch(db, access.clinicId, input.batchId);
  if (batch.status !== 'draft') {
    throw new WorkflowError(409, 'batch_already_decided', `This batch is already ${batch.status}.`);
  }
  if (batch.version !== input.expectedBatchVersion) {
    throw new WorkflowError(409, 'stale_batch_version', 'The batch version changed before this decision.', {
      expected: input.expectedBatchVersion,
      current: batch.version,
    });
  }
  let approvalSnapshot: WorkspaceSnapshot | null = null;
  if (input.decision === 'approve') {
    if (batch.proposedCount === 0) {
      throw new WorkflowError(422, 'no_actions_to_approve', 'This batch contains no policy-allowed actions.');
    }
    approvalSnapshot = await validateDraftStillCurrent(db, principal, access, batch, now);
  }
  const decidedAt = now.toISOString();
  const sequence = await nextAuditSequence(db, access.clinicId);
  const approvalVersionSum = approvalSnapshot?.requests.reduce((sum, request) => sum + request.version, 0) ?? 0;
  const approvalMaxVersion = approvalSnapshot?.requests.reduce((max, request) => Math.max(max, request.version), 0) ?? 0;
  const guard = input.decision === 'approve'
    ? mutationGuard(
        db,
        access.clinicId,
        decidedAt,
        `EXISTS (
            SELECT 1 FROM recovery_batches
            WHERE workspace_id = ? AND id = ? AND status = 'draft' AND version = ? AND policy_version = ?
          )
          AND (SELECT COUNT(*) FROM intake_requests WHERE workspace_id = ?) = ?
          AND (SELECT COALESCE(SUM(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?
          AND (SELECT COALESCE(MAX(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?
          AND NOT EXISTS (
            SELECT 1 FROM recovery_actions a
            LEFT JOIN intake_requests r ON r.workspace_id = a.workspace_id AND r.id = a.request_id
            WHERE a.workspace_id = ? AND a.batch_id = ?
              AND (r.id IS NULL OR r.version <> a.request_version OR a.policy_version <> ?)
          )`,
        [
          access.clinicId,
          batch.id,
          input.expectedBatchVersion,
          POLICY_VERSION,
          access.clinicId,
          approvalSnapshot!.requests.length,
          access.clinicId,
          approvalVersionSum,
          access.clinicId,
          approvalMaxVersion,
          access.clinicId,
          batch.id,
          POLICY_VERSION,
        ],
      )
    : mutationGuard(
        db,
        access.clinicId,
        decidedAt,
        "EXISTS (SELECT 1 FROM recovery_batches WHERE workspace_id = ? AND id = ? AND status = 'draft' AND version = ?)",
        [access.clinicId, batch.id, input.expectedBatchVersion],
      );
  const statement = input.decision === 'approve'
    ? db
        .prepare(`UPDATE recovery_batches SET status = 'approved', version = version + 1, approved_by = ?, approved_at = ?
          WHERE workspace_id = ? AND id = ? AND status = 'draft' AND version = ?`)
        .bind(principal.id, decidedAt, access.clinicId, batch.id, input.expectedBatchVersion)
    : db
        .prepare(`UPDATE recovery_batches SET status = 'rejected', version = version + 1, rejected_by = ?, rejected_at = ?, rejection_reason = ?
          WHERE workspace_id = ? AND id = ? AND status = 'draft' AND version = ?`)
        .bind(principal.id, decidedAt, input.reason?.trim() || null, access.clinicId, batch.id, input.expectedBatchVersion);
  let results: D1Result[];
  try {
    results = await db.batch([
      guard.acquire,
      statement,
      auditStatement(db, access.clinicId, sequence, {
        eventType: input.decision === 'approve' ? 'recovery_batch_approved' : 'recovery_batch_rejected',
        actorId: principal.id,
        entityType: 'recovery_batch',
        entityId: batch.id,
        details: { version: batch.version + 1, reason: input.reason?.trim() || null },
        createdAt: decidedAt,
      }),
      guard.release,
    ]);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      throw new WorkflowError(409, 'decision_conflict', 'The batch or queue changed before this decision completed.');
    }
    throw error;
  }
  if (Number(results[1].meta.changes ?? 0) !== 1) {
    throw new WorkflowError(409, 'decision_conflict', 'Another decision changed this batch first.');
  }
  const updated = await ownedBatch(db, access.clinicId, batch.id);
  return { batch: updated.batch, workspace: await snapshotFromDb(db, principal, access, now) };
}

export async function applyRecoveryBatch(
  principal: Principal,
  input: { batchId: string; expectedBatchVersion: number; idempotencyKey: string },
) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  requireClinicCapability(access.role, 'apply');
  const { row, batch } = await ownedBatch(db, access.clinicId, input.batchId);
  if (batch.status === 'applied') {
    throw new WorkflowError(409, 'duplicate_batch_application', 'This recovery batch was already applied.', {
      appliedAt: batch.appliedAt,
    });
  }
  if (batch.status !== 'approved') {
    throw new WorkflowError(409, 'batch_not_approved', `This batch is ${batch.status}; page approval is required before apply.`);
  }
  if (row.applied_idempotency_key === input.idempotencyKey) {
    throw new WorkflowError(409, 'duplicate_batch_application', 'This apply request was already used.');
  }
  if (batch.version !== input.expectedBatchVersion) {
    throw new WorkflowError(409, 'stale_batch_version', 'The batch version changed before apply.', {
      expected: input.expectedBatchVersion,
      current: batch.version,
    });
  }

  const snapshot = await validateDraftStillCurrent(db, principal, access, batch, now);
  const proposed = batch.actions.filter((action) => action.status === 'proposed');
  if (proposed.length === 0) {
    throw new WorkflowError(422, 'no_actions_to_apply', 'This batch contains no approved actions.');
  }
  const appliedAt = now.toISOString();
  const expectedVersionSum = snapshot.requests.reduce((sum, request) => sum + request.version, 0);
  const expectedMaxVersion = snapshot.requests.reduce((max, request) => Math.max(max, request.version), 0);
  const guard = mutationGuard(
    db,
    access.clinicId,
    appliedAt,
    `EXISTS (
        SELECT 1 FROM recovery_batches
        WHERE workspace_id = ? AND id = ? AND status = 'approved' AND version = ? AND policy_version = ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM recovery_batches
        WHERE workspace_id = ? AND applied_idempotency_key = ?
      )
      AND (SELECT COUNT(*) FROM intake_requests WHERE workspace_id = ?) = ?
      AND (SELECT COALESCE(SUM(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?
      AND (SELECT COALESCE(MAX(version), 0) FROM intake_requests WHERE workspace_id = ?) = ?
      AND NOT EXISTS (
        SELECT 1 FROM recovery_actions a
        LEFT JOIN intake_requests r ON r.workspace_id = a.workspace_id AND r.id = a.request_id
        WHERE a.workspace_id = ? AND a.batch_id = ?
          AND (
            r.id IS NULL OR r.version <> a.request_version OR a.policy_version <> ?
            OR a.status NOT IN ('proposed', 'blocked')
          )
      )`,
    [
      access.clinicId,
      batch.id,
      input.expectedBatchVersion,
      POLICY_VERSION,
      access.clinicId,
      input.idempotencyKey,
      access.clinicId,
      snapshot.requests.length,
      access.clinicId,
      expectedVersionSum,
      access.clinicId,
      expectedMaxVersion,
      access.clinicId,
      batch.id,
      POLICY_VERSION,
    ],
  );
  let sequence = await nextAuditSequence(db, access.clinicId, proposed.length + 1);
  const statements: D1PreparedStatement[] = [guard.acquire];
  const requestUpdateIndexes: number[] = [];
  const actionUpdateIndexes: number[] = [];
  for (const action of proposed) {
    const request = snapshot.requests.find((candidate) => candidate.id === action.requestId)!;
    requestUpdateIndexes.push(statements.length);
    if (action.actionType === 'manual_staff_review') {
      statements.push(
        db
          .prepare(`UPDATE intake_requests SET status = 'waiting_on_staff', version = version + 1, updated_at = ?
            WHERE workspace_id = ? AND id = ? AND version = ?`)
          .bind(appliedAt, access.clinicId, request.id, request.version),
      );
    } else {
      statements.push(
        db
          .prepare(`UPDATE intake_requests SET last_outreach_at = ?, outreach_count = outreach_count + 1,
              version = version + 1, updated_at = ?
            WHERE workspace_id = ? AND id = ? AND version = ?`)
          .bind(appliedAt, appliedAt, access.clinicId, request.id, request.version),
      );
    }
    actionUpdateIndexes.push(statements.length);
    statements.push(
      db
        .prepare(`UPDATE recovery_actions SET status = 'applied', applied_at = ?
          WHERE workspace_id = ? AND id = ? AND status = 'proposed'`)
        .bind(appliedAt, access.clinicId, action.id),
      auditStatement(db, access.clinicId, sequence++, {
        eventType: action.actionType === 'manual_staff_review' ? 'staff_review_staged' : 'simulated_outreach_recorded',
        actorId: principal.id,
        toolName: 'apply_approved_recovery_batch',
        entityType: 'intake_request',
        entityId: request.id,
        details: { batchId: batch.id, actionType: action.actionType, ruleId: action.ruleId, simulated: true },
        createdAt: appliedAt,
      }),
    );
  }
  const batchUpdateIndex = statements.length;
  statements.push(
    db
      .prepare(`UPDATE recovery_batches SET status = 'applied', version = version + 1,
          applied_idempotency_key = ?, applied_at = ?
        WHERE workspace_id = ? AND id = ? AND status = 'approved' AND version = ?`)
      .bind(input.idempotencyKey, appliedAt, access.clinicId, batch.id, input.expectedBatchVersion),
    auditStatement(db, access.clinicId, sequence, {
      eventType: 'recovery_batch_applied',
      actorId: principal.id,
      toolName: 'apply_approved_recovery_batch',
      entityType: 'recovery_batch',
      entityId: batch.id,
      details: { appliedActions: proposed.length, simulated: true },
      createdAt: appliedAt,
    }),
    guard.release,
  );
  let results: D1Result[];
  try {
    results = await db.batch(statements);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      throw new WorkflowError(409, 'atomic_apply_conflict', 'The batch, queue, request versions, or idempotency state changed before apply completed.');
    }
    throw error;
  }
  const guardedUpdates = [...requestUpdateIndexes, ...actionUpdateIndexes, batchUpdateIndex];
  if (guardedUpdates.some((index) => Number(results[index].meta.changes ?? 0) !== 1)) {
    throw new WorkflowError(409, 'atomic_apply_conflict', 'A request changed during apply; no retry was attempted.');
  }
  const updated = await ownedBatch(db, access.clinicId, batch.id);
  return { batch: updated.batch, appliedActions: proposed.length, workspace: await snapshotFromDb(db, principal, access, now) };
}

export async function completeSyntheticInbound(principal: Principal, input: { requestId: string; eventKey: string }) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  requireClinicCapability(access.role, 'complete_inbound');
  if (input.eventKey.startsWith('reset:')) {
    throw new WorkflowError(400, 'reserved_inbound_event_key', 'Synthetic inbound event keys cannot use the reset namespace.');
  }
  const duplicate = await db
    .prepare('SELECT id FROM inbound_events WHERE workspace_id = ? AND event_key = ?')
    .bind(access.clinicId, input.eventKey)
    .first<{ id: string }>();
  if (duplicate) throw new WorkflowError(409, 'duplicate_inbound_event', 'This synthetic inbound event was already processed.');
  const row = await db
    .prepare(`SELECT id, status, missing_step, stalled_since, last_outreach_at, outreach_count, version, created_at, updated_at
      FROM intake_requests WHERE workspace_id = ? AND id = ?`)
    .bind(access.clinicId, input.requestId)
    .first<RequestRow>();
  if (!row) throw new WorkflowError(404, 'request_not_found', 'The request was not found in this workspace.');
  if (row.status !== 'stalled') {
    throw new WorkflowError(409, 'inbound_transition_not_allowed', `Request ${row.id} is already ${row.status}.`);
  }
  const eligibleAction = await db
    .prepare(`SELECT a.id AS action_id, a.batch_id
      FROM recovery_actions a
      INNER JOIN recovery_batches b
        ON b.workspace_id = a.workspace_id AND b.id = a.batch_id
      WHERE a.workspace_id = ? AND a.request_id = ? AND a.status = 'applied'
        AND a.action_type IS NOT NULL AND a.action_type <> 'manual_staff_review'
        AND b.status = 'applied'
      ORDER BY a.applied_at DESC LIMIT 1`)
    .bind(access.clinicId, row.id)
    .first<{ action_id: string; batch_id: string }>();
  if (!eligibleAction) {
    throw new WorkflowError(409, 'inbound_recovery_not_applied', 'Synthetic inbound completion requires an applied, non-manual recovery action for this request.');
  }
  const createdAt = now.toISOString();
  const guard = mutationGuard(
    db,
    access.clinicId,
    createdAt,
    `NOT EXISTS (SELECT 1 FROM inbound_events WHERE workspace_id = ? AND event_key = ?)
      AND EXISTS (
        SELECT 1 FROM intake_requests
        WHERE workspace_id = ? AND id = ? AND status = 'stalled' AND version = ?
      )
      AND EXISTS (
        SELECT 1 FROM recovery_actions a
        INNER JOIN recovery_batches b
          ON b.workspace_id = a.workspace_id AND b.id = a.batch_id
        WHERE a.workspace_id = ? AND a.id = ? AND a.batch_id = ? AND a.request_id = ?
          AND a.status = 'applied' AND a.action_type IS NOT NULL AND a.action_type <> 'manual_staff_review'
          AND b.status = 'applied'
      )`,
    [
      access.clinicId,
      input.eventKey,
      access.clinicId,
      row.id,
      row.version,
      access.clinicId,
      eligibleAction.action_id,
      eligibleAction.batch_id,
      row.id,
    ],
  );
  const sequence = await nextAuditSequence(db, access.clinicId);
  let results: D1Result[];
  try {
    results = await db.batch([
      guard.acquire,
      db
        .prepare(`UPDATE intake_requests SET status = 'ready_for_staff_review', missing_step = NULL,
            version = version + 1, updated_at = ?
          WHERE workspace_id = ? AND id = ? AND status = 'stalled' AND version = ?`)
        .bind(createdAt, access.clinicId, row.id, row.version),
      db
        .prepare(`INSERT INTO inbound_events
          (workspace_id, id, event_key, request_id, event_type, payload_json, created_at)
          VALUES (?, ?, ?, ?, 'synthetic_intake_completed', ?, ?)`)
        .bind(
          access.clinicId,
          crypto.randomUUID(),
          input.eventKey,
          row.id,
          JSON.stringify({ synthetic: true, batchId: eligibleAction.batch_id, actionId: eligibleAction.action_id }),
          createdAt,
        ),
      auditStatement(db, access.clinicId, sequence, {
        eventType: 'synthetic_inbound_completed',
        actorId: principal.id,
        entityType: 'intake_request',
        entityId: row.id,
        details: { eventKey: input.eventKey, batchId: eligibleAction.batch_id, actionId: eligibleAction.action_id, from: 'stalled', to: 'ready_for_staff_review', synthetic: true },
        createdAt,
      }),
      guard.release,
    ]);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      throw new WorkflowError(409, 'inbound_transition_conflict', 'The request, applied recovery action, or event key changed before inbound completion.');
    }
    throw error;
  }
  if (Number(results[1].meta.changes ?? 0) !== 1) {
    throw new WorkflowError(409, 'inbound_transition_conflict', 'The request changed before inbound completion.');
  }
  return { requestId: row.id, status: 'ready_for_staff_review' as const, workspace: await snapshotFromDb(db, principal, access, now) };
}

export async function resetDemoWorkspace(principal: Principal, input: { idempotencyKey: string }) {
  const now = new Date();
  const { db, access } = await readyRepository(principal, now);
  requireClinicCapability(access.role, 'reset');
  const marker = `reset:${input.idempotencyKey}`;
  const duplicate = await db
    .prepare('SELECT id FROM inbound_events WHERE workspace_id = ? AND event_key = ?')
    .bind(access.clinicId, marker)
    .first<{ id: string }>();
  if (duplicate) throw new WorkflowError(409, 'duplicate_reset_request', 'This demo reset was already applied.');
  const createdAt = now.toISOString();
  const sequence = await nextAuditSequence(db, access.clinicId);
  await db.batch([
    db.prepare('DELETE FROM recovery_actions WHERE workspace_id = ?').bind(access.clinicId),
    db.prepare('DELETE FROM recovery_batches WHERE workspace_id = ?').bind(access.clinicId),
    db.prepare('DELETE FROM intake_requests WHERE workspace_id = ?').bind(access.clinicId),
    db.prepare('DELETE FROM inbound_events WHERE workspace_id = ?').bind(access.clinicId),
    ...seedStatements(db, access.clinicId, now),
    db
      .prepare(`INSERT INTO inbound_events
        (workspace_id, id, event_key, request_id, event_type, payload_json, created_at)
        VALUES (?, ?, ?, '*', 'demo_reset', ?, ?)`) 
      .bind(access.clinicId, crypto.randomUUID(), marker, JSON.stringify({ synthetic: true }), createdAt),
    auditStatement(db, access.clinicId, sequence, {
      eventType: 'demo_reset',
      actorId: principal.id,
      entityType: 'workspace',
      details: { records: 6, synthetic: true },
      createdAt,
    }),
  ]);
  return { reset: true as const, workspace: await snapshotFromDb(db, principal, access, now) };
}
