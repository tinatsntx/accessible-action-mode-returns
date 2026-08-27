export const runtimeSchemaStatements = [
  `CREATE TABLE IF NOT EXISTS clinics (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    data_mode TEXT NOT NULL DEFAULT 'synthetic_only',
    retention_days INTEGER NOT NULL DEFAULT 30,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS clinic_memberships (
    clinic_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    role TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    PRIMARY KEY (clinic_id, actor_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_clinic_memberships_actor
    ON clinic_memberships (actor_id, is_default, created_at)`,
  `CREATE TABLE IF NOT EXISTS audit_sequences (
    workspace_id TEXT PRIMARY KEY NOT NULL,
    last_sequence INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS workflow_mutation_guards (
    id TEXT PRIMARY KEY NOT NULL,
    workspace_id TEXT NOT NULL,
    passed INTEGER NOT NULL CHECK (passed = 1),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS intake_requests (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    status TEXT NOT NULL,
    missing_step TEXT,
    stalled_since TEXT,
    last_outreach_at TEXT,
    outreach_count INTEGER NOT NULL DEFAULT 0,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_intake_requests_queue
    ON intake_requests (workspace_id, status, stalled_since)`,
  `CREATE TABLE IF NOT EXISTS recovery_batches (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    status TEXT NOT NULL,
    queue_revision TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    policy_version TEXT NOT NULL,
    stage_idempotency_key TEXT NOT NULL,
    applied_idempotency_key TEXT,
    created_by TEXT NOT NULL,
    approved_by TEXT,
    rejected_by TEXT,
    rejection_reason TEXT,
    created_at TEXT NOT NULL,
    approved_at TEXT,
    rejected_at TEXT,
    applied_at TEXT,
    PRIMARY KEY (workspace_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_recovery_batches_status
    ON recovery_batches (workspace_id, status, created_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_recovery_batches_stage_key
    ON recovery_batches (workspace_id, stage_idempotency_key)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_recovery_batches_apply_key
    ON recovery_batches (workspace_id, applied_idempotency_key)`,
  `CREATE TABLE IF NOT EXISTS recovery_actions (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    request_id TEXT NOT NULL,
    request_version INTEGER NOT NULL,
    policy_version TEXT NOT NULL,
    rule_id TEXT NOT NULL,
    action_type TEXT,
    rationale TEXT NOT NULL,
    blocked_reason TEXT,
    preview TEXT,
    status TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    applied_at TEXT,
    PRIMARY KEY (workspace_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_recovery_actions_batch
    ON recovery_actions (workspace_id, batch_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_recovery_actions_idempotency
    ON recovery_actions (workspace_id, idempotency_key)`,
  `CREATE TABLE IF NOT EXISTS audit_events (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    sequence INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    tool_name TEXT,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_events_created
    ON audit_events (workspace_id, created_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_audit_events_sequence
    ON audit_events (workspace_id, sequence)`,
  `CREATE TABLE IF NOT EXISTS inbound_events (
    workspace_id TEXT NOT NULL,
    id TEXT NOT NULL,
    event_key TEXT NOT NULL,
    request_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_inbound_events_key
    ON inbound_events (workspace_id, event_key)`,
  `CREATE INDEX IF NOT EXISTS idx_inbound_events_retention
    ON inbound_events (workspace_id, created_at)`,
] as const;
