import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const shopperWorkspaces = sqliteTable(
  'shopper_workspaces',
  {
    workspaceId: text('workspace_id').primaryKey(),
    authenticatedUserId: text('authenticated_user_id').notNull(),
    displayName: text('display_name').notNull(),
    dataMode: text('data_mode').notNull().default('synthetic_only'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_shopper_workspaces_user').on(table.authenticatedUserId),
    check('shopper_workspaces_synthetic_check', sql`${table.dataMode} = 'synthetic_only'`),
  ],
);

export const orders = sqliteTable(
  'orders',
  {
    workspaceId: text('workspace_id').notNull(),
    orderId: text('order_id').notNull(),
    orderVersion: integer('order_version').notNull().default(1),
    currency: text('currency').notNull().default('USD'),
    maskedRefundDestination: text('masked_refund_destination').notNull(),
    status: text('status').notNull().default('delivered'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.orderId] }),
    index('idx_orders_workspace_status').on(table.workspaceId, table.status),
    check('orders_version_check', sql`${table.orderVersion} >= 1`),
    check('orders_currency_check', sql`${table.currency} = 'USD'`),
    check('orders_status_check', sql`${table.status} in ('delivered', 'resolution_applied')`),
  ],
);

export const orderItems = sqliteTable(
  'order_items',
  {
    workspaceId: text('workspace_id').notNull(),
    orderId: text('order_id').notNull(),
    itemId: text('item_id').notNull(),
    title: text('title').notNull(),
    variantTitle: text('variant_title').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    quantity: integer('quantity').notNull().default(1),
    fulfillmentStatus: text('fulfillment_status').notNull(),
    returnDeadline: text('return_deadline').notNull(),
    returnStatus: text('return_status').notNull().default('none'),
    exchangeVariantId: text('exchange_variant_id'),
    itemVersion: integer('item_version').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.orderId, table.itemId] }),
    index('idx_order_items_order').on(table.workspaceId, table.orderId, table.itemId),
    check('order_items_price_check', sql`${table.unitPriceMinor} >= 0`),
    check('order_items_quantity_check', sql`${table.quantity} >= 1`),
    check('order_items_version_check', sql`${table.itemVersion} >= 1`),
    check('order_items_fulfillment_check', sql`${table.fulfillmentStatus} in ('delivered', 'in_transit')`),
    check('order_items_return_status_check', sql`${table.returnStatus} in ('none', 'refund_pending', 'exchange_reserved')`),
  ],
);

export const returnPolicies = sqliteTable(
  'return_policies',
  {
    workspaceId: text('workspace_id').notNull(),
    policyVersion: text('policy_version').notNull(),
    effectiveAt: text('effective_at').notNull(),
    rulesJson: text('rules_json').notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.policyVersion] })],
);

export const resolutionPlans = sqliteTable(
  'resolution_plans',
  {
    workspaceId: text('workspace_id').notNull(),
    planId: text('plan_id').notNull(),
    orderId: text('order_id').notNull(),
    planVersion: integer('plan_version').notNull().default(1),
    expectedOrderVersion: integer('expected_order_version').notNull(),
    policyVersion: text('policy_version').notNull(),
    itemVersionsJson: text('item_versions_json').notNull(),
    intentsJson: text('intents_json').notNull(),
    status: text('status').notNull(),
    summary: text('summary').notNull(),
    totalRefundMinor: integer('total_refund_minor').notNull(),
    totalAdditionalCostMinor: integer('total_additional_cost_minor').notNull(),
    returnMethodJson: text('return_method_json'),
    feesJson: text('fees_json').notNull(),
    blockedItemsJson: text('blocked_items_json').notNull(),
    exactDiffJson: text('exact_diff_json').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdBy: text('created_by').notNull(),
    approvedBy: text('approved_by'),
    approvedPlanVersion: integer('approved_plan_version'),
    approvedAt: text('approved_at'),
    rejectedBy: text('rejected_by'),
    rejectedAt: text('rejected_at'),
    rejectionReason: text('rejection_reason'),
    appliedAt: text('applied_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.planId] }),
    index('idx_resolution_plans_status').on(table.workspaceId, table.status, table.createdAt),
    index('idx_resolution_plans_order').on(table.workspaceId, table.orderId, table.createdAt),
    index('idx_resolution_plans_expiry').on(table.workspaceId, table.expiresAt),
    check('resolution_plans_version_check', sql`${table.planVersion} >= 1 and ${table.expectedOrderVersion} >= 1`),
    check('resolution_plans_money_check', sql`${table.totalRefundMinor} >= 0 and ${table.totalAdditionalCostMinor} >= 0`),
    check('resolution_plans_status_check', sql`${table.status} in ('staged', 'approved', 'rejected', 'applied')`),
  ],
);

export const resolutionActions = sqliteTable(
  'resolution_actions',
  {
    workspaceId: text('workspace_id').notNull(),
    actionId: text('action_id').notNull(),
    planId: text('plan_id').notNull(),
    itemId: text('item_id').notNull(),
    itemVersion: integer('item_version').notNull(),
    preferredOutcome: text('preferred_outcome').notNull(),
    resolvedOutcome: text('resolved_outcome').notNull(),
    exchangeVariantId: text('exchange_variant_id'),
    exchangeVariantLabel: text('exchange_variant_label'),
    fallbackOutcome: text('fallback_outcome'),
    refundMinor: integer('refund_minor').notNull(),
    additionalCostMinor: integer('additional_cost_minor').notNull(),
    feeMinor: integer('fee_minor').notNull(),
    policyRuleIdsJson: text('policy_rule_ids_json').notNull(),
    rationale: text('rationale').notNull(),
    blockedReason: text('blocked_reason'),
    status: text('status').notNull(),
    createdAt: text('created_at').notNull(),
    appliedAt: text('applied_at'),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.actionId] }),
    uniqueIndex('idx_resolution_actions_plan_item').on(table.workspaceId, table.planId, table.itemId),
    index('idx_resolution_actions_plan').on(table.workspaceId, table.planId),
    check('resolution_actions_version_check', sql`${table.itemVersion} >= 1`),
    check('resolution_actions_money_check', sql`${table.refundMinor} >= 0 and ${table.additionalCostMinor} >= 0 and ${table.feeMinor} >= 0`),
    check('resolution_actions_outcome_check', sql`${table.resolvedOutcome} in ('refund', 'exchange', 'keep', 'blocked')`),
    check('resolution_actions_status_check', sql`${table.status} in ('planned', 'blocked', 'applied')`),
  ],
);

export const resolutionExecutions = sqliteTable(
  'resolution_executions',
  {
    workspaceId: text('workspace_id').notNull(),
    executionId: text('execution_id').notNull(),
    planId: text('plan_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    orderVersionBefore: integer('order_version_before').notNull(),
    orderVersionAfter: integer('order_version_after').notNull(),
    status: text('status').notNull(),
    resultJson: text('result_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.executionId] }),
    uniqueIndex('idx_resolution_executions_plan').on(table.workspaceId, table.planId),
    uniqueIndex('idx_resolution_executions_idempotency').on(table.workspaceId, table.idempotencyKey),
    index('idx_resolution_executions_created').on(table.workspaceId, table.createdAt),
    check('resolution_executions_version_check', sql`${table.orderVersionBefore} >= 1 and ${table.orderVersionAfter} = ${table.orderVersionBefore} + 1`),
    check('resolution_executions_status_check', sql`${table.status} = 'applied'`),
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
  (table) => [check('workflow_mutation_guards_passed_check', sql`${table.passed} = 1`)],
);

export const auditEvents = sqliteTable(
  'resolution_audit_events',
  {
    workspaceId: text('workspace_id').notNull(),
    eventId: text('event_id').notNull(),
    sequence: integer('sequence').notNull(),
    eventType: text('event_type').notNull(),
    toolName: text('tool_name'),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    resourceVersionBefore: text('resource_version_before'),
    resourceVersionAfter: text('resource_version_after'),
    actorId: text('actor_id').notNull(),
    argumentsHash: text('arguments_hash'),
    outcome: text('outcome').notNull(),
    detailsJson: text('details_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.eventId] }),
    uniqueIndex('idx_resolution_audit_events_sequence').on(table.workspaceId, table.sequence),
    index('idx_resolution_audit_events_created').on(table.workspaceId, table.createdAt),
    check('resolution_audit_events_sequence_check', sql`${table.sequence} >= 1`),
    check('resolution_audit_events_outcome_check', sql`${table.outcome} in ('success', 'rejected')`),
  ],
);

export const demoEvents = sqliteTable(
  'demo_events',
  {
    workspaceId: text('workspace_id').notNull(),
    eventKey: text('event_key').notNull(),
    eventType: text('event_type').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.eventKey] }),
    index('idx_demo_events_created').on(table.workspaceId, table.createdAt),
  ],
);

export const demoControlIdempotency = sqliteTable(
  'demo_control_idempotency',
  {
    workspaceId: text('workspace_id').notNull(),
    eventKey: text('event_key').notNull(),
    eventType: text('event_type').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.eventKey] })],
);

export const demoControlSaturation = sqliteTable(
  'demo_control_saturation',
  {
    workspaceId: text('workspace_id').primaryKey(),
    saturated: integer('saturated').notNull().default(1),
    createdAt: text('created_at').notNull(),
  },
  (table) => [check('demo_control_saturation_check', sql`${table.saturated} = 1`)],
);

export const commerceSourceSnapshots = sqliteTable(
  'commerce_source_snapshots',
  {
    workspaceId: text('workspace_id').primaryKey(),
    sourceMode: text('source_mode').notNull(),
    sourceLabel: text('source_label').notNull(),
    providerOrderId: text('provider_order_id').notNull(),
    providerOrderName: text('provider_order_name').notNull(),
    providerRevision: text('provider_revision').notNull(),
    policyVersion: text('policy_version').notNull(),
    orderJson: text('order_json').notNull(),
    optionsJson: text('options_json').notNull(),
    fixtureVerified: integer('fixture_verified').notNull(),
    deadlineKnown: integer('deadline_known').notNull(),
    syncedAt: text('synced_at').notNull(),
  },
  (table) => [
    index('idx_commerce_source_snapshots_provider').on(
      table.sourceMode,
      table.providerOrderId,
      table.providerRevision,
    ),
    check('commerce_source_snapshots_mode_check', sql`${table.sourceMode} in ('synthetic', 'shopify_development')`),
    check('commerce_source_snapshots_fixture_check', sql`${table.fixtureVerified} in (0, 1)`),
    check('commerce_source_snapshots_deadline_check', sql`${table.deadlineKnown} in (0, 1)`),
  ],
);
