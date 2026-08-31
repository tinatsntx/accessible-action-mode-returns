export const MAX_AUDIT_EVENTS_PER_WORKSPACE = 80;
export const MAX_DEMO_EVENTS_PER_WORKSPACE = 32;
export const MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE = 256;

export const runtimeSchemaStatements = [
  `CREATE TABLE IF NOT EXISTS shopper_workspaces (
    workspace_id TEXT PRIMARY KEY NOT NULL,
    authenticated_user_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    data_mode TEXT NOT NULL DEFAULT 'synthetic_only' CHECK (data_mode = 'synthetic_only'),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_shopper_workspaces_user
    ON shopper_workspaces (authenticated_user_id)`,
  `CREATE TABLE IF NOT EXISTS orders (
    workspace_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    order_version INTEGER NOT NULL DEFAULT 1,
    currency TEXT NOT NULL DEFAULT 'USD',
    masked_refund_destination TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'delivered',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (order_version >= 1),
    CHECK (currency = 'USD'),
    CHECK (status IN ('delivered', 'resolution_applied')),
    PRIMARY KEY (workspace_id, order_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_orders_workspace_status
    ON orders (workspace_id, status)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    workspace_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    title TEXT NOT NULL,
    variant_title TEXT NOT NULL,
    unit_price_minor INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    fulfillment_status TEXT NOT NULL,
    return_deadline TEXT NOT NULL,
    return_status TEXT NOT NULL DEFAULT 'none',
    exchange_variant_id TEXT,
    item_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (unit_price_minor >= 0),
    CHECK (quantity >= 1),
    CHECK (item_version >= 1),
    CHECK (fulfillment_status IN ('delivered', 'in_transit')),
    CHECK (return_status IN ('none', 'refund_pending', 'exchange_reserved')),
    PRIMARY KEY (workspace_id, order_id, item_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order
    ON order_items (workspace_id, order_id, item_id)`,
  `CREATE TABLE IF NOT EXISTS return_policies (
    workspace_id TEXT NOT NULL,
    policy_version TEXT NOT NULL,
    effective_at TEXT NOT NULL,
    rules_json TEXT NOT NULL,
    PRIMARY KEY (workspace_id, policy_version)
  )`,
  `CREATE TABLE IF NOT EXISTS resolution_plans (
    workspace_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    order_id TEXT NOT NULL,
    plan_version INTEGER NOT NULL DEFAULT 1,
    expected_order_version INTEGER NOT NULL,
    policy_version TEXT NOT NULL,
    item_versions_json TEXT NOT NULL,
    intents_json TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL,
    total_refund_minor INTEGER NOT NULL,
    total_additional_cost_minor INTEGER NOT NULL,
    return_method_json TEXT,
    fees_json TEXT NOT NULL,
    blocked_items_json TEXT NOT NULL,
    exact_diff_json TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_by TEXT NOT NULL,
    approved_by TEXT,
    approved_plan_version INTEGER,
    approved_at TEXT,
    rejected_by TEXT,
    rejected_at TEXT,
    rejection_reason TEXT,
    applied_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (plan_version >= 1 AND expected_order_version >= 1),
    CHECK (total_refund_minor >= 0 AND total_additional_cost_minor >= 0),
    CHECK (status IN ('staged', 'approved', 'rejected', 'applied')),
    PRIMARY KEY (workspace_id, plan_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_plans_status
    ON resolution_plans (workspace_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_plans_order
    ON resolution_plans (workspace_id, order_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_plans_expiry
    ON resolution_plans (workspace_id, expires_at)`,
  `CREATE TABLE IF NOT EXISTS resolution_actions (
    workspace_id TEXT NOT NULL,
    action_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    item_version INTEGER NOT NULL,
    preferred_outcome TEXT NOT NULL,
    resolved_outcome TEXT NOT NULL,
    exchange_variant_id TEXT,
    exchange_variant_label TEXT,
    fallback_outcome TEXT,
    refund_minor INTEGER NOT NULL,
    additional_cost_minor INTEGER NOT NULL,
    fee_minor INTEGER NOT NULL,
    policy_rule_ids_json TEXT NOT NULL,
    rationale TEXT NOT NULL,
    blocked_reason TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    applied_at TEXT,
    CHECK (item_version >= 1),
    CHECK (refund_minor >= 0 AND additional_cost_minor >= 0 AND fee_minor >= 0),
    CHECK (resolved_outcome IN ('refund', 'exchange', 'keep', 'blocked')),
    CHECK (status IN ('planned', 'blocked', 'applied')),
    PRIMARY KEY (workspace_id, action_id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_resolution_actions_plan_item
    ON resolution_actions (workspace_id, plan_id, item_id)`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_actions_plan
    ON resolution_actions (workspace_id, plan_id)`,
  `CREATE TABLE IF NOT EXISTS resolution_executions (
    workspace_id TEXT NOT NULL,
    execution_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    order_version_before INTEGER NOT NULL,
    order_version_after INTEGER NOT NULL,
    status TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    CHECK (order_version_before >= 1 AND order_version_after = order_version_before + 1),
    CHECK (status = 'applied'),
    PRIMARY KEY (workspace_id, execution_id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_resolution_executions_plan
    ON resolution_executions (workspace_id, plan_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_resolution_executions_idempotency
    ON resolution_executions (workspace_id, idempotency_key)`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_executions_created
    ON resolution_executions (workspace_id, created_at)`,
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
  `CREATE TABLE IF NOT EXISTS resolution_audit_events (
    workspace_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    sequence INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    tool_name TEXT,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    resource_version_before TEXT,
    resource_version_after TEXT,
    actor_id TEXT NOT NULL,
    arguments_hash TEXT,
    outcome TEXT NOT NULL,
    details_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    CHECK (sequence >= 1),
    CHECK (outcome IN ('success', 'rejected')),
    PRIMARY KEY (workspace_id, event_id)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_resolution_audit_events_sequence
    ON resolution_audit_events (workspace_id, sequence)`,
  `CREATE INDEX IF NOT EXISTS idx_resolution_audit_events_created
    ON resolution_audit_events (workspace_id, created_at)`,
  `CREATE TRIGGER IF NOT EXISTS resolution_audit_events_retention
    AFTER INSERT ON resolution_audit_events
    BEGIN
      DELETE FROM resolution_audit_events
      WHERE workspace_id = NEW.workspace_id
        AND sequence NOT IN (
          SELECT sequence FROM resolution_audit_events
          WHERE workspace_id = NEW.workspace_id
          ORDER BY sequence DESC
          LIMIT ${MAX_AUDIT_EVENTS_PER_WORKSPACE}
        );
    END`,
  `CREATE TABLE IF NOT EXISTS demo_control_idempotency (
    workspace_id TEXT NOT NULL,
    event_key TEXT NOT NULL,
    event_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, event_key)
  )`,
  `CREATE TABLE IF NOT EXISTS demo_control_saturation (
    workspace_id TEXT PRIMARY KEY NOT NULL,
    saturated INTEGER NOT NULL DEFAULT 1 CHECK (saturated = 1),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS demo_events (
    workspace_id TEXT NOT NULL,
    event_key TEXT NOT NULL,
    event_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (workspace_id, event_key)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_demo_events_created
    ON demo_events (workspace_id, created_at)`,
  `CREATE TRIGGER IF NOT EXISTS demo_events_retention
    AFTER INSERT ON demo_events
    BEGIN
      DELETE FROM demo_events
      WHERE workspace_id = NEW.workspace_id
        AND event_key NOT IN (
          SELECT event_key FROM demo_events
          WHERE workspace_id = NEW.workspace_id
          ORDER BY created_at DESC, event_key DESC
          LIMIT ${MAX_DEMO_EVENTS_PER_WORKSPACE}
        );
    END`,
  `INSERT OR IGNORE INTO demo_control_saturation (workspace_id, saturated, created_at)
    SELECT workspace_id, 1, MAX(created_at) FROM demo_events
    GROUP BY workspace_id
    HAVING COUNT(*) > ${MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE}`,
  `INSERT OR IGNORE INTO demo_control_idempotency (workspace_id, event_key, event_type, created_at)
    SELECT candidate.workspace_id, candidate.event_key, candidate.event_type, candidate.created_at
    FROM demo_events AS candidate
    WHERE candidate.event_key IN (
      SELECT retained.event_key FROM demo_events AS retained
      WHERE retained.workspace_id = candidate.workspace_id
      ORDER BY retained.created_at DESC, retained.event_key DESC
      LIMIT ${MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE}
    )
      AND NOT EXISTS (
        SELECT 1 FROM demo_control_idempotency AS known
        WHERE known.workspace_id = candidate.workspace_id AND known.event_key = candidate.event_key
      )`,
  `CREATE TRIGGER IF NOT EXISTS demo_control_idempotency_capacity
    BEFORE INSERT ON demo_control_idempotency
    WHEN EXISTS (SELECT 1 FROM demo_control_saturation WHERE workspace_id = NEW.workspace_id)
      OR (SELECT COUNT(*) FROM demo_control_idempotency WHERE workspace_id = NEW.workspace_id) >= ${MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE}
    BEGIN
      SELECT RAISE(ABORT, 'demo_control_idempotency_limit_reached');
    END`,
  `DELETE FROM resolution_audit_events
    WHERE sequence NOT IN (
      SELECT retained.sequence FROM resolution_audit_events AS retained
      WHERE retained.workspace_id = resolution_audit_events.workspace_id
      ORDER BY retained.sequence DESC
      LIMIT ${MAX_AUDIT_EVENTS_PER_WORKSPACE}
    )`,
  `DELETE FROM demo_events
    WHERE event_key NOT IN (
      SELECT retained.event_key FROM demo_events AS retained
      WHERE retained.workspace_id = demo_events.workspace_id
      ORDER BY retained.created_at DESC, retained.event_key DESC
      LIMIT ${MAX_DEMO_EVENTS_PER_WORKSPACE}
    )`,
  `CREATE TABLE IF NOT EXISTS commerce_source_snapshots (
    workspace_id TEXT PRIMARY KEY NOT NULL,
    source_mode TEXT NOT NULL,
    source_label TEXT NOT NULL,
    provider_order_id TEXT NOT NULL,
    provider_order_name TEXT NOT NULL,
    provider_revision TEXT NOT NULL,
    policy_version TEXT NOT NULL,
    order_json TEXT NOT NULL,
    options_json TEXT NOT NULL,
    fixture_verified INTEGER NOT NULL,
    deadline_known INTEGER NOT NULL,
    synced_at TEXT NOT NULL,
    CHECK (source_mode IN ('synthetic', 'shopify_development')),
    CHECK (fixture_verified IN (0, 1)),
    CHECK (deadline_known IN (0, 1))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_commerce_source_snapshots_provider
    ON commerce_source_snapshots (source_mode, provider_order_id, provider_revision)`,
] as const;
