import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const intakeRequests = sqliteTable(
  'intake_requests',
  {
    workspaceId: text('workspace_id').notNull(),
    id: text('id').notNull(),
    status: text('status').notNull(),
    missingStep: text('missing_step'),
    stalledSince: text('stalled_since'),
    lastOutreachAt: text('last_outreach_at'),
    outreachCount: integer('outreach_count').notNull().default(0),
    version: integer('version').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    index('idx_intake_requests_queue').on(table.workspaceId, table.status, table.stalledSince),
  ],
);

export const clinics = sqliteTable('clinics', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  dataMode: text('data_mode').notNull().default('synthetic_only'),
  retentionDays: integer('retention_days').notNull().default(30),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
});

export const clinicMemberships = sqliteTable(
  'clinic_memberships',
  {
    clinicId: text('clinic_id').notNull(),
    actorId: text('actor_id').notNull(),
    role: text('role').notNull(),
    isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(true),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.clinicId, table.actorId] }),
    index('idx_clinic_memberships_actor').on(table.actorId, table.isDefault, table.createdAt),
  ],
);

export const auditSequences = sqliteTable('audit_sequences', {
  workspaceId: text('workspace_id').primaryKey(),
  lastSequence: integer('last_sequence').notNull(),
});

export const workflowMutationGuards = sqliteTable(
  'workflow_mutation_guards',
  {
    id: text('id').primaryKey(),
    workspaceId: text('workspace_id').notNull(),
    passed: integer('passed').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    check('workflow_mutation_guards_passed_check', sql`${table.passed} = 1`),
  ],
);

export const recoveryBatches = sqliteTable(
  'recovery_batches',
  {
    workspaceId: text('workspace_id').notNull(),
    id: text('id').notNull(),
    status: text('status').notNull(),
    queueRevision: text('queue_revision').notNull(),
    version: integer('version').notNull().default(1),
    policyVersion: text('policy_version').notNull(),
    stageIdempotencyKey: text('stage_idempotency_key').notNull(),
    appliedIdempotencyKey: text('applied_idempotency_key'),
    createdBy: text('created_by').notNull(),
    approvedBy: text('approved_by'),
    rejectedBy: text('rejected_by'),
    rejectionReason: text('rejection_reason'),
    createdAt: text('created_at').notNull(),
    approvedAt: text('approved_at'),
    rejectedAt: text('rejected_at'),
    appliedAt: text('applied_at'),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    index('idx_recovery_batches_status').on(table.workspaceId, table.status, table.createdAt),
    uniqueIndex('idx_recovery_batches_stage_key').on(table.workspaceId, table.stageIdempotencyKey),
    uniqueIndex('idx_recovery_batches_apply_key').on(table.workspaceId, table.appliedIdempotencyKey),
  ],
);

export const recoveryActions = sqliteTable(
  'recovery_actions',
  {
    workspaceId: text('workspace_id').notNull(),
    id: text('id').notNull(),
    batchId: text('batch_id').notNull(),
    requestId: text('request_id').notNull(),
    requestVersion: integer('request_version').notNull(),
    policyVersion: text('policy_version').notNull(),
    ruleId: text('rule_id').notNull(),
    actionType: text('action_type'),
    rationale: text('rationale').notNull(),
    blockedReason: text('blocked_reason'),
    preview: text('preview'),
    status: text('status').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: text('created_at').notNull(),
    appliedAt: text('applied_at'),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    index('idx_recovery_actions_batch').on(table.workspaceId, table.batchId),
    uniqueIndex('idx_recovery_actions_idempotency').on(table.workspaceId, table.idempotencyKey),
  ],
);

export const auditEvents = sqliteTable(
  'audit_events',
  {
    workspaceId: text('workspace_id').notNull(),
    id: text('id').notNull(),
    sequence: integer('sequence').notNull(),
    eventType: text('event_type').notNull(),
    actorId: text('actor_id').notNull(),
    toolName: text('tool_name'),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    detailsJson: text('details_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    index('idx_audit_events_created').on(table.workspaceId, table.createdAt),
    uniqueIndex('idx_audit_events_sequence').on(table.workspaceId, table.sequence),
  ],
);

export const inboundEvents = sqliteTable(
  'inbound_events',
  {
    workspaceId: text('workspace_id').notNull(),
    id: text('id').notNull(),
    eventKey: text('event_key').notNull(),
    requestId: text('request_id').notNull(),
    eventType: text('event_type').notNull(),
    payloadJson: text('payload_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.id] }),
    uniqueIndex('idx_inbound_events_key').on(table.workspaceId, table.eventKey),
    index('idx_inbound_events_retention').on(table.workspaceId, table.createdAt),
  ],
);
