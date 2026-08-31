import { getD1 } from '@/db';
import {
  MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE,
  runtimeSchemaStatements,
} from '@/db/runtime-schema';
import type {
  AppliedResolution,
  AuditEvent,
  CommerceSourceIndicator,
  CommerceSourceMode,
  DropOffOption,
  FallbackOutcome,
  Fee,
  ItemReturnStatus,
  ItemResolution,
  Order,
  PlanStatus,
  Principal,
  ResolutionIntent,
  ResolutionPlan,
  ReturnExchangeOptions,
  ReturnMethodPreference,
  WorkspaceSnapshot,
} from './contracts';
import { WorkflowError } from './errors';
import { CommerceSourceError, type CommerceOrderRead, type CommerceOptionsRead, type CommerceSource } from './commerce/source';
import { createCommerceSource } from './commerce/factory';
import { SHOPIFY_SOURCE } from './commerce/shopify-development';
import {
  calculateResolutionPlan,
  formatMoney,
  getReturnExchangeOptions,
  ITEM_IDS,
  moneyString,
  parseMoney,
  PLAN_TTL_MS,
  POLICY_VERSION,
  SYNTHETIC_ORDER_ID,
  SYNTHETIC_SOURCE,
  type PlanCalculation,
} from './policy';

type WorkspaceRow = {
  workspace_id: string;
  authenticated_user_id: string;
  display_name: string;
  data_mode: string;
};

type SourceSnapshotRow = {
  workspace_id: string;
  source_mode: CommerceSourceMode;
  source_label: string;
  provider_order_id: string;
  provider_order_name: string;
  provider_revision: string;
  policy_version: string;
  order_json: string;
  options_json: string;
  fixture_verified: number;
  deadline_known: number;
  synced_at: string;
};

type RepositorySourceState = {
  source: CommerceSourceIndicator;
  order: Order;
  options: ReturnExchangeOptions;
  policyVersion: string;
  policyRulesJson: string;
  providerOrderId: string;
  providerOrderName: string;
  providerRevision: string;
  fixtureVerified: boolean;
  deadlineKnown: boolean;
};

type OrderRow = {
  order_id: string;
  order_version: number;
  currency: string;
  masked_refund_destination: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type ItemRow = {
  item_id: string;
  title: string;
  variant_title: string;
  unit_price_minor: number;
  quantity: number;
  fulfillment_status: string;
  return_deadline: string;
  return_status: string;
  exchange_variant_id: string | null;
  item_version: number;
  created_at: string;
  updated_at: string;
};

type PlanRow = {
  plan_id: string;
  order_id: string;
  plan_version: number;
  expected_order_version: number;
  policy_version: string;
  item_versions_json: string;
  intents_json: string;
  status: 'staged' | 'approved' | 'rejected' | 'applied';
  summary: string;
  total_refund_minor: number;
  total_additional_cost_minor: number;
  return_method_json: string | null;
  fees_json: string;
  blocked_items_json: string;
  exact_diff_json: string;
  expires_at: string;
  created_by: string;
  approved_by: string | null;
  approved_plan_version: number | null;
  approved_at: string | null;
  rejected_by: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
};

type ActionRow = {
  action_id: string;
  plan_id: string;
  item_id: string;
  item_version: number;
  preferred_outcome: ResolutionIntent['preferredOutcome'];
  resolved_outcome: ItemResolution['resolvedOutcome'];
  exchange_variant_id: string | null;
  exchange_variant_label: string | null;
  fallback_outcome: FallbackOutcome | null;
  refund_minor: number;
  additional_cost_minor: number;
  fee_minor: number;
  policy_rule_ids_json: string;
  rationale: string;
  blocked_reason: string | null;
  status: string;
  created_at: string;
  applied_at: string | null;
};

type AuditRow = {
  event_id: string;
  sequence: number;
  event_type: string;
  tool_name: string | null;
  resource_type: string;
  resource_id: string | null;
  actor_id: string;
  outcome: 'success' | 'rejected';
  details_json: string;
  created_at: string;
};

type AuditInput = {
  eventType: string;
  toolName?: string | null;
  resourceType: string;
  resourceId?: string | null;
  resourceVersionBefore?: string | null;
  resourceVersionAfter?: string | null;
  actorId: string;
  argumentsHash?: string | null;
  outcome?: 'success' | 'rejected';
  details?: Record<string, unknown>;
  createdAt: string;
};

const MAX_PLANS_PER_WORKSPACE = 64;
const COMMERCE_READ_CACHE_TTL_MS = 5_000;
const RETURN_DEADLINE = '2026-09-30T23:59:59.000Z';
const POLICY_RULES_JSON = JSON.stringify({
  syntheticOnly: true,
  freeDropOff: true,
  mailFeeMinor: 600,
  exchangeInventory: { 'SHOES-SIZE-9': true },
  returnDeadline: RETURN_DEADLINE,
});
const schemaReady = new WeakMap<object, Promise<void>>();

type CommerceReadBundle = {
  order: CommerceOrderRead;
  options: CommerceOptionsRead;
};

type CommerceReadCache = {
  value?: CommerceReadBundle;
  pending?: Promise<CommerceReadBundle>;
  expiresAt: number;
  evaluatedAt: number;
};

type ConfiguredCommerceSourceCache = {
  configurationKey: string;
  fetchIdentity: unknown;
  source: CommerceSource;
  reads: CommerceReadCache | null;
};

let configuredSourceCache: ConfiguredCommerceSourceCache | null = null;

function commerceConfigurationKey() {
  const keys = [
    'AAM_COMMERCE_SOURCE',
    'SHOPIFY_SHOP',
    'SHOPIFY_CLIENT_ID',
    'SHOPIFY_CLIENT_SECRET',
    'SHOPIFY_ORDER_ID',
  ] as const;
  const environment = typeof process !== 'undefined' && process.env ? process.env : undefined;
  return JSON.stringify(keys.map((key) => [key, environment?.[key] ?? null]));
}

function globalFetchIdentity() {
  return typeof globalThis.fetch === 'function' ? globalThis.fetch : null;
}

function relevantDeadlineTimes(bundle: CommerceReadBundle) {
  const deadlines = [
    ...bundle.order.order.items.map((item) => item.returnDeadline),
    ...bundle.options.options.optionsByItem.map((item) => item.deadline),
  ];
  return [...new Set(deadlines)]
    .map((deadline) => new Date(deadline).getTime())
    .filter((deadline) => Number.isFinite(deadline));
}

function cacheDeadlineSafe(cache: CommerceReadCache, bundle: CommerceReadBundle, requestedAt: number) {
  return relevantDeadlineTimes(bundle).every((deadline) => (
    cache.evaluatedAt < deadline
  ) === (
    requestedAt < deadline
  ));
}

function sourceErrorWorkflow(error: CommerceSourceError, resourceId?: string) {
  const status = error.code === 'ORDER_NOT_FOUND' ? 404
    : error.code === 'INVALID_INPUT' ? 400
      : error.code.startsWith('SHOPIFY_CONFIGURATION')
        || error.code === 'SHOPIFY_CONFIGURATION_MISSING'
        || error.code === 'SHOPIFY_STORE_NOT_ALLOWED'
        || error.code === 'COMMERCE_SOURCE_INVALID'
        || error.code === 'SHOPIFY_SERVER_ONLY' ? 503
        : error.code === 'SHOPIFY_EXCHANGE_UNAVAILABLE' || error.code === 'SHOPIFY_NOT_RETURNABLE' ? 409
          : 502;
  return new WorkflowError(status, error.code, error.message, {
    resourceId,
    requiredAction: error.retryable
      ? 'Refresh the current Shopify development order and try again.'
      : 'Verify the private Shopify development-store configuration and fixture.',
    retryable: error.retryable,
  });
}

async function configuredCommerceSource(): Promise<CommerceSource> {
  const configurationKey = commerceConfigurationKey();
  const fetchIdentity = globalFetchIdentity();
  if (configuredSourceCache
    && configuredSourceCache.configurationKey === configurationKey
    && configuredSourceCache.fetchIdentity === fetchIdentity) {
    return configuredSourceCache.source;
  }
  try {
    const source = createCommerceSource();
    configuredSourceCache = { configurationKey, fetchIdentity, source, reads: null };
    return source;
  } catch (error) {
    if (error instanceof CommerceSourceError) throw sourceErrorWorkflow(error);
    throw error;
  }
}

async function cachedCommerceRead(source: CommerceSource, now: Date): Promise<CommerceReadBundle> {
  const cache = configuredSourceCache;
  if (!cache || cache.source !== source) {
    throw new Error('The configured commerce source cache was invalidated before its read started.');
  }
  const currentTime = Date.now();
  const requestedAt = now.getTime();
  const reads = cache.reads;
  if (reads?.value && reads.expiresAt > currentTime && cacheDeadlineSafe(reads, reads.value, requestedAt)) {
    return reads.value;
  }
  if (reads?.pending) {
    const value = await reads.pending;
    if (cache.reads === reads && cacheDeadlineSafe(reads, value, requestedAt)) return value;
    if (cache.reads === reads) cache.reads = null;
    return cachedCommerceRead(source, now);
  }
  if (reads && cache.reads === reads) cache.reads = null;

  const pending = (async () => {
    const order = await source.getOrder(SYNTHETIC_ORDER_ID, { now });
    if (order.order.orderId !== SYNTHETIC_ORDER_ID || order.provider.fixtureVerified !== true) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The configured commerce source did not return the verified AAM-2048 fixture.');
    }
    const options = await source.getReturnExchangeOptions(
      order,
      order.order.items.map((item) => item.itemId),
      { now },
    );
    return { order, options };
  })();
  const entry: CommerceReadCache = { pending, expiresAt: 0, evaluatedAt: requestedAt };
  cache.reads = entry;
  try {
    const value = await pending;
    if (cache.reads === entry) {
      cache.reads = { value, expiresAt: Date.now() + COMMERCE_READ_CACHE_TTL_MS, evaluatedAt: requestedAt };
    }
    return value;
  } catch (error) {
    if (cache.reads === entry) cache.reads = null;
    throw error;
  }
}

function orderVersionLabel(version: number) {
  return `order-v${version}`;
}

function planVersionLabel(version: number) {
  return `plan-v${version}`;
}

function safeJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function sourceIndicator(mode: CommerceSourceMode): CommerceSourceIndicator {
  return mode === 'shopify_development' ? SHOPIFY_SOURCE : SYNTHETIC_SOURCE;
}

function sourceOrderId(order: Order) {
  return order.orderId;
}

function numericVersion(value: string, fallback = 1) {
  const match = /(?:^|-)v(\d+)$/.exec(value);
  if (!match) return fallback;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizedSourceOrder(order: Order, orderVersion: number, itemVersion: number): Order {
  return {
    orderId: order.orderId,
    orderVersion: orderVersionLabel(orderVersion),
    currency: order.currency,
    maskedRefundDestination: order.maskedRefundDestination,
    status: order.status,
    items: order.items.map((item) => ({
      itemId: item.itemId,
      title: item.title,
      variantTitle: item.variantTitle,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      fulfillmentStatus: item.fulfillmentStatus,
      returnDeadline: item.returnDeadline,
      itemVersion: `item-v${itemVersion}`,
      returnStatus: 'none' as const,
    })),
    existingReturns: [],
    // Snapshots are compared across requests; presentation timestamps are
    // added when the order is hydrated rather than persisted in this cache.
    generatedAt: '',
    source: sourceIndicator(order.source.mode),
    readOnly: true,
  };
}

function normalizedSourceOptions(options: ReturnExchangeOptions, order: Order): ReturnExchangeOptions {
  return {
    orderId: order.orderId,
    orderVersion: order.orderVersion,
    optionsByItem: options.optionsByItem.map((option) => ({
      itemId: option.itemId,
      eligible: option.eligible,
      blockedReason: option.blockedReason,
      refundAmount: option.refundAmount,
      refundDestinationMasked: option.refundDestinationMasked,
      exchangeVariants: option.exchangeVariants.map((variant) => ({
        variantId: variant.variantId,
        label: variant.label,
        available: variant.available,
        additionalCost: variant.additionalCost,
      })),
      additionalAmountDue: option.additionalAmountDue,
      fees: option.fees.map((fee) => ({ feeId: fee.feeId, label: fee.label, amount: fee.amount })),
      deadline: option.deadline,
    })),
    dropOffOptions: options.dropOffOptions.map((method) => ({
      methodId: method.methodId,
      type: method.type,
      label: method.label,
      description: method.description,
      fee: method.fee,
    })),
    policyVersion: options.policyVersion,
    generatedAt: '',
    source: sourceIndicator(order.source.mode),
    readOnly: true,
  };
}

function stableJson(value: unknown) {
  return JSON.stringify(canonicalJson(value));
}

function sourceOptionsComparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sourceOptionsComparable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== 'orderVersion' && key !== 'generatedAt')
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, sourceOptionsComparable(entry)]),
    );
  }
  return value;
}

function sourceOptionsComparableJson(value: unknown) {
  return JSON.stringify(sourceOptionsComparable(value));
}

function currentOptionsFromSnapshot(snapshot: SourceSnapshotRow, order: Order, now: Date): ReturnExchangeOptions {
  const parsed = safeJson<ReturnExchangeOptions | null>(snapshot.options_json, null);
  if (!parsed || !Array.isArray(parsed.optionsByItem) || !Array.isArray(parsed.dropOffOptions)) {
    throw new WorkflowError(500, 'DATA_INTEGRITY_ERROR', 'The configured commerce source snapshot is invalid.', {
      requiredAction: 'Refresh the workspace after the source snapshot is repaired.',
    });
  }
  const byItem = new Map(parsed.optionsByItem.map((item) => [item.itemId, item]));
  return {
    ...parsed,
    orderId: order.orderId,
    orderVersion: order.orderVersion,
    optionsByItem: order.items.map((item) => {
      const option = byItem.get(item.itemId);
      if (!option) {
        return {
          itemId: item.itemId,
          eligible: false,
          blockedReason: 'The current commerce source did not return options for this item.',
          refundAmount: '0.00',
          refundDestinationMasked: order.maskedRefundDestination,
          exchangeVariants: [],
          additionalAmountDue: '0.00',
          fees: [],
          deadline: item.returnDeadline,
        };
      }
      if (item.returnStatus !== 'none') {
        return {
          ...option,
          eligible: false,
          blockedReason: 'A return or exchange is already pending for this item.',
          refundAmount: '0.00',
          additionalAmountDue: '0.00',
        };
      }
      return {
        ...option,
        refundDestinationMasked: order.maskedRefundDestination,
        deadline: option.deadline || item.returnDeadline,
      };
    }),
    generatedAt: now.toISOString(),
    source: order.source,
    readOnly: true,
  };
}

async function readSourceSnapshot(db: D1Database, workspaceId: string) {
  return db
    .prepare(`SELECT workspace_id, source_mode, source_label, provider_order_id, provider_order_name,
        provider_revision, policy_version, order_json, options_json, fixture_verified, deadline_known, synced_at
      FROM commerce_source_snapshots WHERE workspace_id = ?`)
    .bind(workspaceId)
    .first<SourceSnapshotRow>();
}

async function sourceStateFromDb(db: D1Database, workspaceId: string, order: Order, now: Date): Promise<RepositorySourceState> {
  const snapshot = await readSourceSnapshot(db, workspaceId);
  if (!snapshot) {
    if (order.source.mode !== 'synthetic') {
      throw new WorkflowError(500, 'DATA_INTEGRITY_ERROR', 'The Shopify development source snapshot is unavailable.', {
        requiredAction: 'Refresh the hosted Site after the Shopify source is synchronized.',
      });
    }
    return {
      source: SYNTHETIC_SOURCE,
      order,
      options: getReturnExchangeOptions(order, now),
      policyVersion: POLICY_VERSION,
      policyRulesJson: POLICY_RULES_JSON,
      providerOrderId: `synthetic:order:${order.orderId}`,
      providerOrderName: order.orderId,
      providerRevision: order.orderVersion,
      fixtureVerified: true,
      deadlineKnown: true,
    };
  }
  const source = sourceIndicator(snapshot.source_mode);
  if (snapshot.source_mode !== order.source.mode) {
    throw new WorkflowError(409, 'UNAUTHORIZED', 'The commerce source does not belong to this authenticated workspace.', {
      requiredAction: 'Open the hosted Site with the matching authenticated workspace.',
    });
  }
  if (snapshot.fixture_verified !== 1) {
    throw new WorkflowError(500, 'DATA_INTEGRITY_ERROR', 'The commerce source snapshot is not a verified test fixture.', {
      requiredAction: 'Refresh the workspace after the verified source fixture is synchronized.',
    });
  }
  return {
    source,
    order,
    options: currentOptionsFromSnapshot(snapshot, order, now),
    policyVersion: snapshot.policy_version,
    policyRulesJson: snapshot.source_mode === 'synthetic' ? POLICY_RULES_JSON : snapshot.options_json,
    providerOrderId: snapshot.provider_order_id,
    providerOrderName: snapshot.provider_order_name,
    providerRevision: snapshot.provider_revision,
    fixtureVerified: true,
    deadlineKnown: snapshot.deadline_known === 1,
  };
}

async function ensureSchema(db: D1Database) {
  const key = db as unknown as object;
  let ready = schemaReady.get(key);
  if (!ready) {
    ready = (async () => {
      await db.batch(runtimeSchemaStatements.map((statement) => db.prepare(statement)));
      await db.prepare('PRAGMA optimize').run();
    })().catch((error) => {
      schemaReady.delete(key);
      throw error;
    });
    schemaReady.set(key, ready);
  }
  await ready;
}

async function hashArguments(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function nextAuditSequence(db: D1Database, workspaceId: string, count = 1) {
  const row = await db
    .prepare(`INSERT INTO audit_sequences (workspace_id, last_sequence)
      VALUES (?, (SELECT COALESCE(MAX(sequence), 0) + ? FROM resolution_audit_events WHERE workspace_id = ?))
      ON CONFLICT(workspace_id) DO UPDATE SET last_sequence = last_sequence + ?
      RETURNING last_sequence - ? + 1 AS first_sequence`)
    .bind(workspaceId, count, workspaceId, count, count)
    .first<{ first_sequence: number }>();
  if (!row) throw new Error('Could not allocate an audit sequence.');
  return Number(row.first_sequence);
}

const SAFE_AUDIT_RESOURCE_ID = /^[A-Za-z0-9:_-]+$/;

function canonicalAuditResourceId(value: string | null | undefined) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= 80 && SAFE_AUDIT_RESOURCE_ID.test(normalized)
    ? normalized
    : null;
}

function auditStatement(db: D1Database, workspaceId: string, sequence: number, input: AuditInput) {
  const eventId = crypto.randomUUID();
  return {
    eventId,
    statement: db
      .prepare(`INSERT INTO resolution_audit_events
        (workspace_id, event_id, sequence, event_type, tool_name, resource_type, resource_id,
          resource_version_before, resource_version_after, actor_id, arguments_hash, outcome, details_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        workspaceId,
        eventId,
        sequence,
        input.eventType,
        input.toolName ?? null,
        input.resourceType,
        input.resourceId ?? null,
        input.resourceVersionBefore ?? null,
        input.resourceVersionAfter ?? null,
        input.actorId,
        input.argumentsHash ?? null,
        input.outcome ?? 'success',
        JSON.stringify(input.details ?? {}),
        input.createdAt,
      ),
  };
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

function isDemoControlLimitFailure(error: unknown) {
  return error instanceof Error && /demo_control_idempotency_limit_reached/i.test(error.message);
}

function demoControlLimitError() {
  return new WorkflowError(429, 'DEMO_CONTROL_LIMIT_REACHED', 'This synthetic workspace reached its control idempotency limit.', {
    requiredAction: 'Use a new authenticated synthetic workspace for another control run.',
  });
}

async function demoControlCapacity(db: D1Database, workspaceId: string) {
  return db
    .prepare(`SELECT COUNT(*) AS count,
        EXISTS (SELECT 1 FROM demo_control_saturation WHERE workspace_id = ?) AS saturated
      FROM demo_control_idempotency WHERE workspace_id = ?`)
    .bind(workspaceId, workspaceId)
    .first<{ count: number; saturated: number }>();
}

function demoControlCapacityReached(capacity: { count: number; saturated: number } | null | undefined) {
  return Number(capacity?.count ?? 0) >= MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE
    || Number(capacity?.saturated ?? 0) === 1;
}

async function existingDemoControlKey(db: D1Database, workspaceId: string, eventKey: string) {
  return db
    .prepare('SELECT event_key FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = ?')
    .bind(workspaceId, eventKey)
    .first<{ event_key: string }>();
}

function seedStatements(db: D1Database, workspaceId: string, now: Date) {
  const createdAt = now.toISOString();
  return [
    db
      .prepare(`INSERT INTO orders
        (workspace_id, order_id, order_version, currency, masked_refund_destination, status, created_at, updated_at)
        VALUES (?, ?, 1, 'USD', 'Original payment method (synthetic, masked)', 'delivered', ?, ?)`)
      .bind(workspaceId, SYNTHETIC_ORDER_ID, createdAt, createdAt),
    db
      .prepare(`INSERT INTO order_items
        (workspace_id, order_id, item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
          return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at)
        VALUES (?, ?, ?, 'Blue field jacket', 'Midnight blue · Medium', 7400, 1, 'delivered', ?, 'none', NULL, 1, ?, ?)`)
      .bind(workspaceId, SYNTHETIC_ORDER_ID, ITEM_IDS.jacket, RETURN_DEADLINE, createdAt, createdAt),
    db
      .prepare(`INSERT INTO order_items
        (workspace_id, order_id, item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
          return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at)
        VALUES (?, ?, ?, 'Everyday running shoes', 'Stone · Size 8.5', 9600, 1, 'delivered', ?, 'none', NULL, 1, ?, ?)`)
      .bind(workspaceId, SYNTHETIC_ORDER_ID, ITEM_IDS.shoes, RETURN_DEADLINE, createdAt, createdAt),
    db
      .prepare(`INSERT INTO order_items
        (workspace_id, order_id, item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
          return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at)
        VALUES (?, ?, ?, 'Countertop coffee maker', 'Matte black', 11900, 1, 'delivered', ?, 'none', NULL, 1, ?, ?)`)
      .bind(workspaceId, SYNTHETIC_ORDER_ID, ITEM_IDS.coffee, RETURN_DEADLINE, createdAt, createdAt),
    db
      .prepare(`INSERT INTO return_policies (workspace_id, policy_version, effective_at, rules_json)
        VALUES (?, ?, ?, ?)`)
      .bind(
        workspaceId,
        POLICY_VERSION,
        createdAt,
        POLICY_RULES_JSON,
      ),
  ];
}

function workspaceIdentity(principal: Principal, sourceMode: CommerceSourceMode) {
  return sourceMode === 'synthetic' ? principal.id : `${sourceMode}:${principal.id}`;
}

function normalizedItemVersion(item: Order['items'][number]) {
  return numericVersion(item.itemVersion);
}

function sourceDataStatements(
  db: D1Database,
  workspaceId: string,
  order: Order,
  policyVersion: string,
  policyRulesJson: string,
  now: Date,
) {
  const createdAt = now.toISOString();
  const orderVersion = numericVersion(order.orderVersion);
  return [
    db
      .prepare(`INSERT INTO orders
        (workspace_id, order_id, order_version, currency, masked_refund_destination, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        workspaceId,
        sourceOrderId(order),
        orderVersion,
        order.currency,
        order.maskedRefundDestination,
        order.status,
        createdAt,
        createdAt,
      ),
    ...order.items.map((item) => db
      .prepare(`INSERT INTO order_items
        (workspace_id, order_id, item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
          return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', NULL, ?, ?, ?)`)
      .bind(
        workspaceId,
        sourceOrderId(order),
        item.itemId,
        item.title,
        item.variantTitle,
        parseMoney(item.unitPrice),
        item.quantity,
        item.fulfillmentStatus,
        item.returnDeadline,
        normalizedItemVersion(item),
        createdAt,
        createdAt,
      )),
    db
      .prepare(`INSERT INTO return_policies (workspace_id, policy_version, effective_at, rules_json)
        VALUES (?, ?, ?, ?)`)
      .bind(workspaceId, policyVersion, createdAt, policyRulesJson),
  ];
}

function sourceSnapshotStatement(
  db: D1Database,
  workspaceId: string,
  read: CommerceOrderRead,
  options: ReturnExchangeOptions,
  order: Order,
  now: Date,
) {
  const source = read.provider.source;
  return db
    .prepare(`INSERT INTO commerce_source_snapshots
      (workspace_id, source_mode, source_label, provider_order_id, provider_order_name, provider_revision,
        policy_version, order_json, options_json, fixture_verified, deadline_known, synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(workspace_id) DO UPDATE SET
        source_mode = excluded.source_mode,
        source_label = excluded.source_label,
        provider_order_id = excluded.provider_order_id,
        provider_order_name = excluded.provider_order_name,
        provider_revision = excluded.provider_revision,
        policy_version = excluded.policy_version,
        order_json = excluded.order_json,
        options_json = excluded.options_json,
        fixture_verified = excluded.fixture_verified,
        deadline_known = excluded.deadline_known,
        synced_at = excluded.synced_at`)
    .bind(
      workspaceId,
      source.mode,
      source.label,
      read.provider.providerOrderId,
      read.provider.providerOrderName,
      read.provider.providerRevision,
      options.policyVersion,
      stableJson(order),
      stableJson(options),
      read.provider.fixtureVerified ? 1 : 0,
      read.provider.deadlineKnown ? 1 : 0,
      now.toISOString(),
    );
}

async function syncSourceSnapshot(
  db: D1Database,
  workspaceId: string,
  source: CommerceSource,
  now: Date,
) {
  let read: CommerceOrderRead;
  let readOptions: CommerceOptionsRead;
  try {
    const cached = await cachedCommerceRead(source, now);
    read = cached.order;
    readOptions = cached.options;
    // Re-check the allowlisted fixture at the workspace boundary even when a
    // bounded cache entry is reused. This keeps a cache hit subject to the
    // same source validation as a fresh provider read.
    if (read.order.orderId !== SYNTHETIC_ORDER_ID || read.provider.fixtureVerified !== true
      || readOptions.provider.fixtureVerified !== true || readOptions.provider.provider !== source.kind) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The configured commerce source did not return the verified AAM-2048 fixture.');
    }
  } catch (error) {
    if (error instanceof CommerceSourceError) throw sourceErrorWorkflow(error, SYNTHETIC_ORDER_ID);
    throw error;
  }

  const existingSnapshot = await readSourceSnapshot(db, workspaceId);
  const existingOrder = await db
    .prepare('SELECT order_version FROM orders WHERE workspace_id = ? AND order_id = ?')
    .bind(workspaceId, SYNTHETIC_ORDER_ID)
    .first<{ order_version: number }>();
  const currentOrderVersion = Number(existingOrder?.order_version ?? 0);
  const nextOrderVersion = currentOrderVersion > 0 ? currentOrderVersion : 1;
  const normalizedOrder = normalizedSourceOrder(read.order, nextOrderVersion, 1);
  const normalizedOptions = normalizedSourceOptions(readOptions.options, normalizedOrder);
  const normalizedOptionsJson = stableJson(normalizedOptions);
  const providerChanged = !existingSnapshot
    || existingSnapshot.provider_revision !== read.provider.providerRevision
    || existingSnapshot.provider_order_id !== read.provider.providerOrderId;
  const optionsChanged = Boolean(existingSnapshot
    && sourceOptionsComparableJson(safeJson(existingSnapshot.options_json, null))
      !== sourceOptionsComparableJson(normalizedOptions));

  if (source.kind === 'synthetic') {
    await ensureWorkspaceSeed(db, workspaceId, {
      id: workspaceId,
      displayName: workspaceId,
      localDevelopment: true,
    }, now);
    if (!existingSnapshot) {
      await db.batch([
        sourceSnapshotStatement(db, workspaceId, read, normalizedOptions, normalizedOrder, now),
      ]);
    }
    return;
  }

  if (!existingSnapshot || !existingOrder) {
    const policyVersion = readOptions.options.policyVersion;
    await db.batch([
      ...sourceDataStatements(db, workspaceId, normalizedOrder, policyVersion, normalizedOptionsJson, now),
      sourceSnapshotStatement(db, workspaceId, read, normalizedOptions, normalizedOrder, now),
    ]);
    return;
  }

  if (!providerChanged && !optionsChanged) return;

  const nextVersion = currentOrderVersion + 1;
  const refreshedOrder = normalizedSourceOrder(read.order, nextVersion, 1);
  const refreshedOptions = normalizedSourceOptions(readOptions.options, refreshedOrder);
  const refreshedOptionsJson = stableJson(refreshedOptions);
  const sequence = await nextAuditSequence(db, workspaceId);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: 'commerce_source_refreshed',
    resourceType: 'order',
    resourceId: SYNTHETIC_ORDER_ID,
    resourceVersionBefore: orderVersionLabel(currentOrderVersion),
    resourceVersionAfter: orderVersionLabel(nextVersion),
    actorId: workspaceId,
    details: {
      sourceMode: source.kind,
      providerRevisionChanged: providerChanged,
      optionsChanged,
      fixtureVerified: read.provider.fixtureVerified,
    },
    createdAt: now.toISOString(),
  });
  await db.batch([
    db.prepare('DELETE FROM order_items WHERE workspace_id = ? AND order_id = ?').bind(workspaceId, SYNTHETIC_ORDER_ID),
    db.prepare('DELETE FROM return_policies WHERE workspace_id = ?').bind(workspaceId),
    db
      .prepare(`UPDATE orders SET order_version = ?, currency = ?, masked_refund_destination = ?, status = ?, updated_at = ?
        WHERE workspace_id = ? AND order_id = ?`)
      .bind(nextVersion, refreshedOrder.currency, refreshedOrder.maskedRefundDestination, refreshedOrder.status, now.toISOString(), workspaceId, SYNTHETIC_ORDER_ID),
    ...refreshedOrder.items.map((item) => db
      .prepare(`INSERT INTO order_items
        (workspace_id, order_id, item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
          return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'none', NULL, 1, ?, ?)`)
      .bind(
        workspaceId,
        SYNTHETIC_ORDER_ID,
        item.itemId,
        item.title,
        item.variantTitle,
        parseMoney(item.unitPrice),
        item.quantity,
        item.fulfillmentStatus,
        item.returnDeadline,
        now.toISOString(),
        now.toISOString(),
      )),
    db
      .prepare(`INSERT INTO return_policies (workspace_id, policy_version, effective_at, rules_json)
        VALUES (?, ?, ?, ?)`)
      .bind(workspaceId, refreshedOptions.policyVersion, now.toISOString(), refreshedOptionsJson),
    sourceSnapshotStatement(db, workspaceId, read, refreshedOptions, refreshedOrder, now),
    audit.statement,
  ]);
}

async function resolveWorkspace(db: D1Database, principal: Principal, sourceMode: CommerceSourceMode, now: Date) {
  const identity = workspaceIdentity(principal, sourceMode);
  const read = () => db
    .prepare(`SELECT workspace_id, authenticated_user_id, display_name, data_mode
      FROM shopper_workspaces WHERE authenticated_user_id = ?`)
    .bind(identity)
    .first<WorkspaceRow>();
  let row = await read();
  if (!row) {
    const createdAt = now.toISOString();
    await db
      .prepare(`INSERT OR IGNORE INTO shopper_workspaces
        (workspace_id, authenticated_user_id, display_name, data_mode, created_at, updated_at)
        VALUES (?, ?, ?, 'synthetic_only', ?, ?)`)
      .bind(identity, identity, principal.displayName, createdAt, createdAt)
      .run();
    row = await read();
  }
  // The legacy D1 table intentionally remains synthetic-only for migration
  // compatibility. Source ownership is enforced by the composite identity
  // and commerce_source_snapshots row above.
  if (!row || row.authenticated_user_id !== identity || row.data_mode !== 'synthetic_only') {
    throw new WorkflowError(403, 'UNAUTHORIZED', 'A valid authenticated commerce workspace is required.', {
      requiredAction: 'Open the hosted Site with the authenticated account that owns this workspace.',
    });
  }
  if (row.workspace_id !== identity) {
    throw new WorkflowError(403, 'UNAUTHORIZED', 'The commerce workspace does not match the authenticated source.', {
      requiredAction: 'Open the hosted Site with the matching authenticated workspace.',
    });
  }
  return row;
}

async function ensureWorkspaceSeed(db: D1Database, workspaceId: string, principal: Principal, now: Date) {
  const existing = await db
    .prepare('SELECT order_id FROM orders WHERE workspace_id = ? AND order_id = ?')
    .bind(workspaceId, SYNTHETIC_ORDER_ID)
    .first<{ order_id: string }>();
  if (existing) return;

  const createdAt = now.toISOString();
  const sequence = await nextAuditSequence(db, workspaceId);
  const seeded = auditStatement(db, workspaceId, sequence, {
    eventType: 'workspace_seeded',
    resourceType: 'order',
    resourceId: SYNTHETIC_ORDER_ID,
    resourceVersionAfter: orderVersionLabel(1),
    actorId: principal.id,
    details: { items: 3, dataClassification: 'synthetic_demo_data' },
    createdAt,
  });
  const guard = mutationGuard(
    db,
    workspaceId,
    createdAt,
    'NOT EXISTS (SELECT 1 FROM orders WHERE workspace_id = ? AND order_id = ?)',
    [workspaceId, SYNTHETIC_ORDER_ID],
  );
  try {
    await db.batch([guard.acquire, ...seedStatements(db, workspaceId, now), seeded.statement, guard.release]);
  } catch (error) {
    const after = await db
      .prepare('SELECT order_id FROM orders WHERE workspace_id = ? AND order_id = ?')
      .bind(workspaceId, SYNTHETIC_ORDER_ID)
      .first<{ order_id: string }>();
    if (!after) throw error;
  }
}

async function readyRepository(principal: Principal, now: Date) {
  const source = await configuredCommerceSource();
  const db = getD1();
  await ensureSchema(db);
  const workspace = await resolveWorkspace(db, principal, source.kind, now);
  await syncSourceSnapshot(db, workspace.workspace_id, source, now);
  return { db, workspaceId: workspace.workspace_id, source };
}

function hydrateOrder(
  row: OrderRow,
  itemRows: ItemRow[],
  now: Date,
  source: CommerceSourceIndicator = SYNTHETIC_SOURCE,
): Order {
  const items = itemRows.map((item) => {
    if (!['none', 'refund_pending', 'exchange_reserved'].includes(item.return_status)) {
      throw new WorkflowError(500, 'DATA_INTEGRITY_ERROR', 'An order item has an unsupported return state.', {
        resourceId: item.item_id,
        requiredAction: 'Refresh the workspace after the return state is repaired.',
      });
    }
    const returnStatus = item.return_status as ItemReturnStatus;
    return {
    itemId: item.item_id,
    title: item.title,
    variantTitle: item.variant_title,
    unitPrice: moneyString(item.unit_price_minor),
    quantity: item.quantity,
    fulfillmentStatus: item.fulfillment_status === 'delivered' ? 'delivered' as const : 'in_transit' as const,
    returnDeadline: item.return_deadline,
    returnStatus,
    itemVersion: `item-v${item.item_version}`,
    };
  });
  return {
    orderId: row.order_id,
    orderVersion: orderVersionLabel(row.order_version),
    currency: 'USD',
    maskedRefundDestination: row.masked_refund_destination,
    status: row.status === 'resolution_applied' ? 'resolution_applied' : 'delivered',
    items,
    existingReturns: items
      .filter((item) => item.returnStatus !== 'none')
      .map((item) => ({
        itemId: item.itemId,
        outcome: item.returnStatus === 'exchange_reserved' ? 'exchange' as const : 'refund' as const,
        status: item.returnStatus,
      })),
    generatedAt: now.toISOString(),
    source,
    readOnly: true,
  };
}

async function ownedOrder(db: D1Database, workspaceId: string, orderId: string, now: Date) {
  const row = await db
    .prepare(`SELECT order_id, order_version, currency, masked_refund_destination, status, created_at, updated_at
      FROM orders WHERE workspace_id = ? AND order_id = ?`)
    .bind(workspaceId, orderId)
    .first<OrderRow>();
  if (!row) {
    throw new WorkflowError(404, 'ORDER_NOT_FOUND', 'The order was not found in this authenticated workspace.', {
      resourceId: orderId,
      requiredAction: 'Read the current order ID from this page and try again.',
    });
  }
  const result = await db
    .prepare(`SELECT item_id, title, variant_title, unit_price_minor, quantity, fulfillment_status,
        return_deadline, return_status, exchange_variant_id, item_version, created_at, updated_at
      FROM order_items WHERE workspace_id = ? AND order_id = ? ORDER BY rowid ASC`)
    .bind(workspaceId, orderId)
    .all<ItemRow>();
  const snapshot = await readSourceSnapshot(db, workspaceId);
  const source = snapshot ? sourceIndicator(snapshot.source_mode) : SYNTHETIC_SOURCE;
  return { row, itemRows: result.results, order: hydrateOrder(row, result.results, now, source) };
}

async function planRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT plan_id, order_id, plan_version, expected_order_version, policy_version, item_versions_json,
        intents_json, status, summary, total_refund_minor, total_additional_cost_minor, return_method_json,
        fees_json, blocked_items_json, exact_diff_json, expires_at, created_by, approved_by,
        approved_plan_version, approved_at, rejected_by, rejected_at, rejection_reason, applied_at,
        created_at, updated_at
      FROM resolution_plans WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 8`)
    .bind(workspaceId)
    .all<PlanRow>();
  return result.results;
}

async function actionRows(db: D1Database, workspaceId: string, planId?: string) {
  const query = planId
    ? `SELECT action_id, plan_id, item_id, item_version, preferred_outcome, resolved_outcome,
        exchange_variant_id, exchange_variant_label, fallback_outcome, refund_minor, additional_cost_minor,
        fee_minor, policy_rule_ids_json, rationale, blocked_reason, status, created_at, applied_at
      FROM resolution_actions WHERE workspace_id = ? AND plan_id = ? ORDER BY rowid ASC`
    : `SELECT action_id, plan_id, item_id, item_version, preferred_outcome, resolved_outcome,
        exchange_variant_id, exchange_variant_label, fallback_outcome, refund_minor, additional_cost_minor,
        fee_minor, policy_rule_ids_json, rationale, blocked_reason, status, created_at, applied_at
      FROM resolution_actions WHERE workspace_id = ? AND plan_id IN (
        SELECT plan_id FROM resolution_plans WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 8
      ) ORDER BY rowid ASC`;
  const statement = db.prepare(query);
  const result = planId
    ? await statement.bind(workspaceId, planId).all<ActionRow>()
    : await statement.bind(workspaceId, workspaceId).all<ActionRow>();
  return result.results;
}

function hydrateAction(row: ActionRow, order: Order): ItemResolution {
  return {
    itemId: row.item_id,
    title: order.items.find((item) => item.itemId === row.item_id)?.title ?? row.item_id,
    itemVersion: `item-v${row.item_version}`,
    preferredOutcome: row.preferred_outcome,
    resolvedOutcome: row.resolved_outcome,
    exchangeVariantId: row.exchange_variant_id,
    exchangeVariantLabel: row.exchange_variant_label,
    fallbackOutcome: row.fallback_outcome,
    refundAmount: moneyString(row.refund_minor),
    additionalCost: moneyString(row.additional_cost_minor),
    fee: moneyString(row.fee_minor),
    policyRuleIds: safeJson<string[]>(row.policy_rule_ids_json, []),
    rationale: row.rationale,
    blockedReason: row.blocked_reason,
  };
}

function visiblePlanStatus(
  row: PlanRow,
  actions: ActionRow[],
  order: Order,
  now: Date,
  currentPolicyVersion = order.source.mode === 'synthetic' ? POLICY_VERSION : row.policy_version,
): PlanStatus {
  if (row.status === 'applied' || row.status === 'rejected') return row.status;
  if (now.getTime() >= new Date(row.expires_at).getTime()) return 'expired';
  const staleItems = actions.some((action) => {
    const item = order.items.find((candidate) => candidate.itemId === action.item_id);
    return !item || item.itemVersion !== `item-v${action.item_version}`;
  });
  const stagedItemVersions = safeJson<Record<string, string>>(row.item_versions_json, {});
  const currentItemVersions = Object.fromEntries(order.items.map((item) => [item.itemId, item.itemVersion]));
  const staleItemSnapshot = JSON.stringify(canonicalJson(stagedItemVersions)) !== JSON.stringify(canonicalJson(currentItemVersions));
  if (row.expected_order_version !== Number(order.orderVersion.replace('order-v', '')) || row.policy_version !== currentPolicyVersion || staleItems || staleItemSnapshot) {
    return 'stale';
  }
  return row.status;
}

function hydratePlan(
  row: PlanRow,
  rows: ActionRow[],
  order: Order,
  principal: Principal,
  now: Date,
  currentPolicyVersion?: string,
): ResolutionPlan {
  const status = visiblePlanStatus(row, rows, order, now, currentPolicyVersion);
  return {
    planId: row.plan_id,
    planVersion: planVersionLabel(row.plan_version),
    status,
    approvalStatus: row.status === 'rejected' ? 'rejected' : row.status === 'approved' || row.status === 'applied' ? 'approved' : 'pending',
    approvedByMasked: row.approved_by
      ? row.approved_by === principal.id ? 'Current signed-in shopper' : 'Authenticated shopper'
      : null,
    approvedAt: row.approved_at,
    rejectedAt: row.rejected_at,
    expiresAt: row.expires_at,
    expectedOrderVersion: orderVersionLabel(row.expected_order_version),
    policyVersion: row.policy_version,
    summary: row.summary,
    itemResolutions: rows.map((action) => hydrateAction(action, order)),
    returnMethod: safeJson<DropOffOption | null>(row.return_method_json, null),
    totalRefund: moneyString(row.total_refund_minor),
    totalAdditionalCost: moneyString(row.total_additional_cost_minor),
    fees: safeJson<Fee[]>(row.fees_json, []),
    blockedItems: safeJson(row.blocked_items_json, []),
    exactDiff: safeJson(row.exact_diff_json, []),
    requiresPageApproval: true,
    submitted: row.status === 'applied',
    createdAt: row.created_at,
    appliedAt: row.applied_at,
  };
}

async function ownedPlan(db: D1Database, workspaceId: string, planId: string, principal: Principal, now: Date) {
  const row = await db
    .prepare(`SELECT plan_id, order_id, plan_version, expected_order_version, policy_version, item_versions_json,
        intents_json, status, summary, total_refund_minor, total_additional_cost_minor, return_method_json,
        fees_json, blocked_items_json, exact_diff_json, expires_at, created_by, approved_by,
        approved_plan_version, approved_at, rejected_by, rejected_at, rejection_reason, applied_at,
        created_at, updated_at
      FROM resolution_plans WHERE workspace_id = ? AND plan_id = ?`)
    .bind(workspaceId, planId)
    .first<PlanRow>();
  if (!row) {
    throw new WorkflowError(404, 'PLAN_NOT_FOUND', 'The resolution plan was not found in this authenticated workspace.', {
      resourceId: planId,
      requiredAction: 'Read the current plan from this page or stage a new one.',
    });
  }
  const actions = await actionRows(db, workspaceId, planId);
  const { order } = await ownedOrder(db, workspaceId, row.order_id, now);
  return { row, actions, order, plan: hydratePlan(row, actions, order, principal, now) };
}

async function auditRows(db: D1Database, workspaceId: string) {
  const result = await db
    .prepare(`SELECT event_id, sequence, event_type, tool_name, resource_type, resource_id, actor_id,
        outcome, details_json, created_at
      FROM resolution_audit_events WHERE workspace_id = ? ORDER BY sequence DESC LIMIT 80`)
    .bind(workspaceId)
    .all<AuditRow>();
  return result.results;
}

function hydrateAudit(row: AuditRow, principal: Principal): AuditEvent {
  return {
    eventId: row.event_id,
    sequence: row.sequence,
    eventType: row.event_type,
    toolName: row.tool_name,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    actorLabel: row.actor_id === principal.id ? 'Current signed-in shopper' : 'Authenticated shopper',
    outcome: row.outcome,
    details: safeJson(row.details_json, {}),
    createdAt: row.created_at,
  };
}

async function snapshotFromDb(db: D1Database, workspaceId: string, principal: Principal, now: Date): Promise<WorkspaceSnapshot> {
  await assertCurrentPolicy(db, workspaceId, SYNTHETIC_ORDER_ID, now);
  const { order } = await ownedOrder(db, workspaceId, SYNTHETIC_ORDER_ID, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, order, now);
  const [plans, actions, audits] = await Promise.all([
    planRows(db, workspaceId),
    actionRows(db, workspaceId),
    auditRows(db, workspaceId),
  ]);
  return {
    store: {
      id: sourceState.source.mode === 'synthetic' ? 'morrow-and-pine' : 'aam-returns-test',
      name: sourceState.source.mode === 'synthetic' ? 'Morrow & Pine' : 'AAM Returns Test',
      dataMode: sourceState.source.mode,
    },
    source: sourceState.source,
    viewer: {
      displayName: principal.localDevelopment ? 'Local synthetic shopper' : 'Signed-in shopper',
      localDevelopment: principal.localDevelopment,
    },
    order,
    options: sourceState.options,
    plans: plans.map((plan) => hydratePlan(
      plan,
      actions.filter((action) => action.plan_id === plan.plan_id),
      order,
      principal,
      now,
      sourceState.policyVersion,
    )),
    auditEvents: audits.map((row) => hydrateAudit(row, principal)),
    generatedAt: now.toISOString(),
    readOnly: true,
  };
}

export async function getWorkspace(principal: Principal, options?: { now?: Date }) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  return snapshotFromDb(db, workspaceId, principal, now);
}

export async function getOrder(
  principal: Principal,
  orderId: string,
  options?: { auditTool?: string | null; now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  await assertCurrentPolicy(db, workspaceId, orderId, now);
  const { order } = await ownedOrder(db, workspaceId, orderId, now);
  if (options?.auditTool) {
    const sequence = await nextAuditSequence(db, workspaceId);
    const audit = auditStatement(db, workspaceId, sequence, {
      eventType: 'order_read',
      toolName: options.auditTool,
      resourceType: 'order',
      resourceId: orderId,
      resourceVersionAfter: order.orderVersion,
      actorId: principal.id,
      details: { itemCount: order.items.length, maskedOnly: true },
      createdAt: now.toISOString(),
    });
    await audit.statement.run();
  }
  return { order, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function getOptions(
  principal: Principal,
  input: { orderId: string; itemIds: string[]; expectedOrderVersion: number },
  options?: { auditTool?: string | null; now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  const { row, order } = await ownedOrder(db, workspaceId, input.orderId, now);
  await assertCurrentPolicy(db, workspaceId, input.orderId, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, order, now);
  if (row.order_version !== input.expectedOrderVersion) {
    throw new WorkflowError(409, 'STALE_ORDER', 'The order changed before its options were read.', {
      resourceId: input.orderId,
      currentVersion: order.orderVersion,
      requiredAction: 'Read the current order, then request options with its latest version.',
      retryable: true,
    });
  }
  const known = new Set(order.items.map((item) => item.itemId));
  if (input.itemIds.some((itemId) => !known.has(itemId))) {
    throw new WorkflowError(400, 'INVALID_INPUT', 'At least one item ID is not part of this order.', {
      resourceId: input.orderId,
      requiredAction: 'Use only item IDs returned by get_order.',
    });
  }
  const allOptions = sourceState.options;
  const selected = { ...allOptions, optionsByItem: allOptions.optionsByItem.filter((item) => input.itemIds.includes(item.itemId)) };
  if (options?.auditTool) {
    const sequence = await nextAuditSequence(db, workspaceId);
    const audit = auditStatement(db, workspaceId, sequence, {
      eventType: 'options_read',
      toolName: options.auditTool,
      resourceType: 'order',
      resourceId: input.orderId,
      resourceVersionAfter: order.orderVersion,
      actorId: principal.id,
      argumentsHash: await hashArguments(input),
      details: { itemIds: input.itemIds, policyVersion: sourceState.policyVersion, sourceMode: sourceState.source.mode },
      createdAt: now.toISOString(),
    });
    await audit.statement.run();
  }
  return { options: selected, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalJson(entry)]),
    );
  }
  return value;
}

function calculationFingerprint(calculation: PlanCalculation) {
  return JSON.stringify(canonicalJson({
    itemResolutions: calculation.itemResolutions,
    returnMethod: calculation.returnMethod,
    totalRefund: calculation.totalRefund,
    totalAdditionalCost: calculation.totalAdditionalCost,
    fees: calculation.fees,
    blockedItems: calculation.blockedItems,
    exactDiff: calculation.exactDiff,
    summary: calculation.summary,
  }));
}

function storedCalculation(row: PlanRow, actions: ActionRow[], order: Order): PlanCalculation {
  return {
    itemResolutions: actions.map((action) => hydrateAction(action, order)),
    returnMethod: safeJson<DropOffOption | null>(row.return_method_json, null),
    totalRefund: moneyString(row.total_refund_minor),
    totalAdditionalCost: moneyString(row.total_additional_cost_minor),
    fees: safeJson(row.fees_json, []),
    blockedItems: safeJson(row.blocked_items_json, []),
    exactDiff: safeJson(row.exact_diff_json, []),
    summary: row.summary,
  };
}

function immutablePlanGuard(workspaceId: string, row: PlanRow, actions: ActionRow[]) {
  const actionChecks = actions.map(() => `EXISTS (
    SELECT 1 FROM resolution_actions
    WHERE workspace_id = ? AND plan_id = ? AND action_id = ?
      AND json_array(
        item_id, item_version, preferred_outcome, resolved_outcome, exchange_variant_id,
        exchange_variant_label, fallback_outcome, refund_minor, additional_cost_minor, fee_minor,
        policy_rule_ids_json, rationale, blocked_reason, status, created_at
      ) = ?
  )`).join(' AND ');
  return {
    sql: `EXISTS (
        SELECT 1 FROM resolution_plans
        WHERE workspace_id = ? AND plan_id = ?
          AND json_array(
            order_id, item_versions_json, intents_json, summary, total_refund_minor,
            total_additional_cost_minor, return_method_json, fees_json, blocked_items_json,
            exact_diff_json, expires_at, created_by
          ) = ?
      )
      AND (SELECT COUNT(*) FROM resolution_actions WHERE workspace_id = ? AND plan_id = ?) = ?
      ${actionChecks ? `AND ${actionChecks}` : ''}`,
    bindings: [
      workspaceId,
      row.plan_id,
      JSON.stringify([
        row.order_id,
        row.item_versions_json,
        row.intents_json,
        row.summary,
        row.total_refund_minor,
        row.total_additional_cost_minor,
        row.return_method_json,
        row.fees_json,
        row.blocked_items_json,
        row.exact_diff_json,
        row.expires_at,
        row.created_by,
      ]),
      workspaceId,
      row.plan_id,
      actions.length,
      ...actions.flatMap((action) => [
        workspaceId,
        row.plan_id,
        action.action_id,
        JSON.stringify([
          action.item_id,
          action.item_version,
          action.preferred_outcome,
          action.resolved_outcome,
          action.exchange_variant_id,
          action.exchange_variant_label,
          action.fallback_outcome,
          action.refund_minor,
          action.additional_cost_minor,
          action.fee_minor,
          action.policy_rule_ids_json,
          action.rationale,
          action.blocked_reason,
          action.status,
          action.created_at,
        ]),
      ]),
    ],
  };
}

async function assertCurrentPolicy(db: D1Database, workspaceId: string, resourceId: string, now: Date) {
  const snapshot = await readSourceSnapshot(db, workspaceId);
  const expectedPolicyVersion = snapshot?.policy_version ?? POLICY_VERSION;
  const expectedPolicyRules = snapshot
    ? snapshot.source_mode === 'synthetic' ? POLICY_RULES_JSON : snapshot.options_json
    : POLICY_RULES_JSON;
  const policy = await db
    .prepare(`SELECT policy_version, effective_at, rules_json FROM return_policies
      WHERE workspace_id = ? ORDER BY effective_at DESC, policy_version DESC LIMIT 1`)
    .bind(workspaceId)
    .first<{ policy_version: string; effective_at: string; rules_json: string }>();
  const count = await db
    .prepare('SELECT COUNT(*) AS count FROM return_policies WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ count: number }>();
  if (
    !policy
    || Number(count?.count ?? 0) !== 1
    || policy.policy_version !== expectedPolicyVersion
    || policy.rules_json !== expectedPolicyRules
    || new Date(policy.effective_at).getTime() > now.getTime()
  ) {
    throw new WorkflowError(409, 'POLICY_CHANGED', 'The merchant return policy changed after this plan was staged.', {
      resourceId,
      requiredAction: 'Read the current options and stage a new plan.',
    });
  }
}

async function validateCurrentPlan(
  db: D1Database,
  workspaceId: string,
  row: PlanRow,
  actions: ActionRow[],
  order: Order,
  now: Date,
) {
  if (now.getTime() >= new Date(row.expires_at).getTime()) {
    throw new WorkflowError(409, 'PLAN_EXPIRED', 'This plan expired before it could be used.', {
      resourceId: row.plan_id,
      currentVersion: planVersionLabel(row.plan_version),
      requiredAction: 'Stage a new plan from the current order and options.',
    });
  }
  await assertCurrentPolicy(db, workspaceId, row.plan_id, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, order, now);
  if (row.policy_version !== sourceState.policyVersion) {
    throw new WorkflowError(409, 'POLICY_CHANGED', 'The staged plan references an outdated merchant policy.', {
      resourceId: row.plan_id,
      requiredAction: 'Read the current options and stage a new plan.',
    });
  }
  const currentOrderVersion = Number(order.orderVersion.replace('order-v', ''));
  const intents = safeJson<ResolutionIntent[]>(row.intents_json, []);
  const stagedItemVersions = safeJson<Record<string, string>>(row.item_versions_json, {});
  const currentItemVersions = Object.fromEntries(order.items.map((item) => [item.itemId, item.itemVersion]));
  const staleAction = actions.find((action) => order.items.find((item) => item.itemId === action.item_id)?.itemVersion !== `item-v${action.item_version}`);
  if (
    currentOrderVersion !== row.expected_order_version
    || actions.length !== order.items.length
    || staleAction
    || JSON.stringify(canonicalJson(stagedItemVersions)) !== JSON.stringify(canonicalJson(currentItemVersions))
  ) {
    throw new WorkflowError(409, 'STALE_ORDER', 'The order or one of its items changed after this plan was staged.', {
      resourceId: row.order_id,
      currentVersion: order.orderVersion,
      requiredAction: 'Read the current order and options, then stage a new plan.',
      retryable: true,
    });
  }
  const method: ReturnMethodPreference = safeJson<DropOffOption | null>(row.return_method_json, null)?.type === 'mail'
    ? 'mail'
    : 'any_free_method';
  const recalculated = calculateResolutionPlan(order, sourceState.options, intents, method);
  if (calculationFingerprint(recalculated) !== calculationFingerprint(storedCalculation(row, actions, order))) {
    throw new WorkflowError(409, 'POLICY_CHANGED', 'The authoritative options no longer produce the staged plan.', {
      resourceId: row.plan_id,
      requiredAction: 'Read the current options and stage a new plan.',
    });
  }
  return recalculated;
}

function terminalPlanPredicate() {
  return `(status = 'rejected'
    OR (status = 'staged' AND expires_at <= ?))`;
}

function reclaimTerminalPlanStatements(db: D1Database, workspaceId: string, now: Date) {
  const expiresAt = now.toISOString();
  const terminalPlans = `SELECT plan_id FROM resolution_plans
    WHERE workspace_id = ? AND ${terminalPlanPredicate()}`;
  return [
    // Delete dependents before plans. There are intentionally no foreign keys
    // on this historical D1 schema, so make the cleanup explicit and atomic.
    db
      .prepare(`DELETE FROM resolution_actions
        WHERE workspace_id = ? AND plan_id IN (${terminalPlans})`)
      .bind(workspaceId, workspaceId, expiresAt),
    db
      .prepare(`DELETE FROM resolution_executions
        WHERE workspace_id = ? AND plan_id IN (${terminalPlans})`)
      .bind(workspaceId, workspaceId, expiresAt),
    db
      .prepare(`DELETE FROM resolution_plans
        WHERE workspace_id = ? AND ${terminalPlanPredicate()}`)
      .bind(workspaceId, expiresAt),
  ];
}

function planLimitError(sourceMode: CommerceSourceMode): WorkflowError {
  return new WorkflowError(429, 'PLAN_LIMIT_REACHED', 'This commerce workspace reached its plan history limit.', {
    requiredAction: sourceMode === 'synthetic'
      ? 'Use the page-only reset control before staging another plan.'
      : 'Read the current plan history before staging another plan.',
  });
}

export async function stageResolutionPlan(
  principal: Principal,
  input: {
    orderId: string;
    expectedOrderVersion: number;
    intents: ResolutionIntent[];
    preferredReturnMethod: ReturnMethodPreference;
  },
  options?: { now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  const { row: orderRow, order } = await ownedOrder(db, workspaceId, input.orderId, now);
  if (orderRow.order_version !== input.expectedOrderVersion) {
    throw new WorkflowError(409, 'STALE_ORDER', 'The order changed before this plan was staged.', {
      resourceId: input.orderId,
      currentVersion: order.orderVersion,
      requiredAction: 'Read the current order and options, then stage a new plan.',
      retryable: true,
    });
  }
  const knownItems = new Set(order.items.map((item) => item.itemId));
  if (input.intents.some((intent) => !knownItems.has(intent.itemId))) {
    throw new WorkflowError(400, 'INVALID_INPUT', 'At least one intent refers to an item outside this order.', {
      resourceId: input.orderId,
      requiredAction: 'Use only item IDs returned by get_order.',
    });
  }
  await assertCurrentPolicy(db, workspaceId, input.orderId, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, order, now);
  const count = await db
    .prepare('SELECT COUNT(*) AS count FROM resolution_plans WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ count: number }>();
  const planCount = Number(count?.count ?? 0);
  if (planCount >= MAX_PLANS_PER_WORKSPACE) {
    const terminalCount = await db
      .prepare(`SELECT COUNT(*) AS count FROM resolution_plans
        WHERE workspace_id = ? AND ${terminalPlanPredicate()}`)
      .bind(workspaceId, now.toISOString())
      .first<{ count: number }>();
    if (Number(terminalCount?.count ?? 0) === 0) throw planLimitError(sourceState.source.mode);
  }
  const reclaimTerminalPlans = planCount >= MAX_PLANS_PER_WORKSPACE
    ? reclaimTerminalPlanStatements(db, workspaceId, now)
    : [];

  const calculation = calculateResolutionPlan(order, sourceState.options, input.intents, input.preferredReturnMethod);
  const planId = `PLAN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + PLAN_TTL_MS).toISOString();
  const sequence = await nextAuditSequence(db, workspaceId);
  const argumentHash = await hashArguments(input);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: 'resolution_plan_staged',
    toolName: 'stage_resolution_plan',
    resourceType: 'resolution_plan',
    resourceId: planId,
    resourceVersionAfter: planVersionLabel(1),
    actorId: principal.id,
    argumentsHash: argumentHash,
    details: {
      orderId: input.orderId,
      orderVersion: order.orderVersion,
      blockedItems: calculation.blockedItems.length,
      submitted: false,
      sourceMode: sourceState.source.mode,
    },
    createdAt,
  });
  const itemChecks = order.items.map(() => `EXISTS (
    SELECT 1 FROM order_items WHERE workspace_id = ? AND order_id = ? AND item_id = ? AND item_version = ?
  )`).join(' AND ');
  const itemBindings = order.items.flatMap((item) => [
    workspaceId,
    input.orderId,
    item.itemId,
    Number(item.itemVersion.replace('item-v', '')),
  ]);
  const guard = mutationGuard(
    db,
    workspaceId,
    createdAt,
    `EXISTS (SELECT 1 FROM orders WHERE workspace_id = ? AND order_id = ? AND order_version = ?)
      AND EXISTS (SELECT 1 FROM return_policies WHERE workspace_id = ? AND policy_version = ? AND rules_json = ?)
      AND (SELECT COUNT(*) FROM return_policies WHERE workspace_id = ?) = 1
      AND (SELECT COUNT(*) FROM resolution_plans WHERE workspace_id = ?) < ?
      AND ${itemChecks}`,
    [
      workspaceId,
      input.orderId,
      input.expectedOrderVersion,
      workspaceId,
      sourceState.policyVersion,
      sourceState.policyRulesJson,
      workspaceId,
      workspaceId,
      MAX_PLANS_PER_WORKSPACE,
      ...itemBindings,
    ],
  );
  try {
    await db.batch([
      ...reclaimTerminalPlans,
      guard.acquire,
      db
        .prepare(`INSERT INTO resolution_plans
          (workspace_id, plan_id, order_id, plan_version, expected_order_version, policy_version,
            item_versions_json, intents_json, status, summary, total_refund_minor, total_additional_cost_minor,
            return_method_json, fees_json, blocked_items_json, exact_diff_json, expires_at, created_by,
            created_at, updated_at)
          VALUES (?, ?, ?, 1, ?, ?, ?, ?, 'staged', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          workspaceId,
          planId,
          input.orderId,
          input.expectedOrderVersion,
          sourceState.policyVersion,
          JSON.stringify(Object.fromEntries(order.items.map((item) => [item.itemId, item.itemVersion]))),
          JSON.stringify(input.intents),
          calculation.summary,
          parseMoney(calculation.totalRefund),
          parseMoney(calculation.totalAdditionalCost),
          calculation.returnMethod ? JSON.stringify(calculation.returnMethod) : null,
          JSON.stringify(calculation.fees),
          JSON.stringify(calculation.blockedItems),
          JSON.stringify(calculation.exactDiff),
          expiresAt,
          principal.id,
          createdAt,
          createdAt,
        ),
      ...calculation.itemResolutions.map((resolution) => db
        .prepare(`INSERT INTO resolution_actions
          (workspace_id, action_id, plan_id, item_id, item_version, preferred_outcome, resolved_outcome,
            exchange_variant_id, exchange_variant_label, fallback_outcome, refund_minor, additional_cost_minor,
            fee_minor, policy_rule_ids_json, rationale, blocked_reason, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          workspaceId,
          crypto.randomUUID(),
          planId,
          resolution.itemId,
          Number(resolution.itemVersion.replace('item-v', '')),
          resolution.preferredOutcome,
          resolution.resolvedOutcome,
          resolution.exchangeVariantId,
          resolution.exchangeVariantLabel,
          resolution.fallbackOutcome,
          parseMoney(resolution.refundAmount),
          parseMoney(resolution.additionalCost),
          parseMoney(resolution.fee),
          JSON.stringify(resolution.policyRuleIds),
          resolution.rationale,
          resolution.blockedReason,
          resolution.resolvedOutcome === 'blocked' ? 'blocked' : 'planned',
          createdAt,
        )),
      audit.statement,
      guard.release,
    ]);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      const currentOrder = await db
        .prepare('SELECT order_version FROM orders WHERE workspace_id = ? AND order_id = ?')
        .bind(workspaceId, input.orderId)
        .first<{ order_version: number }>();
      const remainingCount = await db
        .prepare('SELECT COUNT(*) AS count FROM resolution_plans WHERE workspace_id = ?')
        .bind(workspaceId)
        .first<{ count: number }>();
      const remainingTerminalCount = await db
        .prepare(`SELECT COUNT(*) AS count FROM resolution_plans
          WHERE workspace_id = ? AND ${terminalPlanPredicate()}`)
        .bind(workspaceId, now.toISOString())
        .first<{ count: number }>();
      if (currentOrder?.order_version === input.expectedOrderVersion
        && Number(remainingCount?.count ?? 0) >= MAX_PLANS_PER_WORKSPACE
        && Number(remainingTerminalCount?.count ?? 0) === 0) {
        throw planLimitError(sourceState.source.mode);
      }
      throw new WorkflowError(409, 'STALE_ORDER', 'The order changed while this plan was being staged.', {
        resourceId: input.orderId,
        requiredAction: 'Read the current order and options, then stage a new plan.',
        retryable: true,
      });
    }
    throw error;
  }
  const updated = await ownedPlan(db, workspaceId, planId, principal, now);
  return { plan: updated.plan, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function getResolutionPlan(
  principal: Principal,
  planId: string,
  options?: { auditTool?: string | null; now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  await assertCurrentPolicy(db, workspaceId, planId, now);
  const current = await ownedPlan(db, workspaceId, planId, principal, now);
  if (options?.auditTool) {
    const sequence = await nextAuditSequence(db, workspaceId);
    const audit = auditStatement(db, workspaceId, sequence, {
      eventType: 'resolution_plan_read',
      toolName: options.auditTool,
      resourceType: 'resolution_plan',
      resourceId: planId,
      resourceVersionAfter: current.plan.planVersion,
      actorId: principal.id,
      details: { status: current.plan.status, approvalStatus: current.plan.approvalStatus },
      createdAt: now.toISOString(),
    });
    await audit.statement.run();
  }
  return { plan: current.plan, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function decideResolutionPlan(
  principal: Principal,
  input: { planId: string; expectedPlanVersion: number; decision: 'approve' | 'reject'; reason?: string },
  options?: { now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  const current = await ownedPlan(db, workspaceId, input.planId, principal, now);
  if (current.row.status === 'rejected') {
    throw new WorkflowError(409, 'PLAN_REJECTED', 'This plan was already rejected.', {
      resourceId: input.planId,
      requiredAction: 'Stage a new plan if the shopper wants to continue.',
    });
  }
  if (current.row.status !== 'staged') {
    throw new WorkflowError(409, 'STALE_PLAN', `This plan is already ${current.row.status}.`, {
      resourceId: input.planId,
      currentVersion: planVersionLabel(current.row.plan_version),
      requiredAction: 'Read the current plan state before deciding what to do next.',
    });
  }
  if (current.row.plan_version !== input.expectedPlanVersion) {
    throw new WorkflowError(409, 'STALE_PLAN', 'The plan version changed before the page decision.', {
      resourceId: input.planId,
      currentVersion: planVersionLabel(current.row.plan_version),
      requiredAction: 'Review the latest plan version on the page.',
    });
  }
  await validateCurrentPlan(db, workspaceId, current.row, current.actions, current.order, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, current.order, now);
  if (input.decision === 'approve') {
    if (current.plan.blockedItems.length > 0) {
      throw new WorkflowError(422, 'INVALID_INPUT', 'A plan with blocked items cannot be approved.', {
        resourceId: input.planId,
        requiredAction: 'Revise the item choices and stage a plan with no blocked items.',
      });
    }
  }

  const decidedAt = now.toISOString();
  const sequence = await nextAuditSequence(db, workspaceId);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: input.decision === 'approve' ? 'resolution_plan_approved' : 'resolution_plan_rejected',
    resourceType: 'resolution_plan',
    resourceId: input.planId,
    resourceVersionBefore: planVersionLabel(input.expectedPlanVersion),
    resourceVersionAfter: planVersionLabel(input.expectedPlanVersion),
    actorId: principal.id,
    argumentsHash: await hashArguments({ ...input, reason: input.reason ? '[provided]' : null }),
    details: { pageOnly: true, reasonProvided: Boolean(input.reason), sourceMode: sourceState.source.mode },
    createdAt: decidedAt,
  });
  const itemChecks = current.order.items.map(() => `EXISTS (
    SELECT 1 FROM order_items WHERE workspace_id = ? AND order_id = ? AND item_id = ? AND item_version = ?
  )`).join(' AND ');
  const itemBindings = current.order.items.flatMap((item) => [
    workspaceId,
    current.row.order_id,
    item.itemId,
    Number(item.itemVersion.replace('item-v', '')),
  ]);
  const contentGuard = immutablePlanGuard(workspaceId, current.row, current.actions);
  const guardAt = options?.now ? decidedAt : new Date().toISOString();
  const approvalCondition = input.decision === 'approve'
    ? `EXISTS (
        SELECT 1 FROM resolution_plans
        WHERE workspace_id = ? AND plan_id = ? AND status = 'staged' AND plan_version = ?
          AND expected_order_version = ? AND policy_version = ? AND expires_at > ?
      )
      AND EXISTS (SELECT 1 FROM orders WHERE workspace_id = ? AND order_id = ? AND order_version = ?)
      AND EXISTS (SELECT 1 FROM return_policies WHERE workspace_id = ? AND policy_version = ? AND rules_json = ?)
      AND (SELECT COUNT(*) FROM return_policies WHERE workspace_id = ?) = 1
      AND ${itemChecks}
      AND ${contentGuard.sql}`
    : `EXISTS (
        SELECT 1 FROM resolution_plans
        WHERE workspace_id = ? AND plan_id = ? AND status = 'staged' AND plan_version = ?
      )
      AND ${contentGuard.sql}`;
  const approvalBindings = input.decision === 'approve'
    ? [
        workspaceId,
        input.planId,
        input.expectedPlanVersion,
        current.row.expected_order_version,
        sourceState.policyVersion,
        guardAt,
        workspaceId,
        current.row.order_id,
        current.row.expected_order_version,
        workspaceId,
        sourceState.policyVersion,
        sourceState.policyRulesJson,
        workspaceId,
        ...itemBindings,
        ...contentGuard.bindings,
      ]
    : [workspaceId, input.planId, input.expectedPlanVersion, ...contentGuard.bindings];
  const guard = mutationGuard(db, workspaceId, decidedAt, approvalCondition, approvalBindings);
  const decisionStatement = input.decision === 'approve'
    ? db
        .prepare(`UPDATE resolution_plans SET status = 'approved', approved_by = ?, approved_plan_version = ?,
            approved_at = ?, updated_at = ?
          WHERE workspace_id = ? AND plan_id = ? AND status = 'staged' AND plan_version = ?`)
        .bind(principal.id, input.expectedPlanVersion, decidedAt, decidedAt, workspaceId, input.planId, input.expectedPlanVersion)
    : db
        .prepare(`UPDATE resolution_plans SET status = 'rejected', rejected_by = ?, rejected_at = ?,
            rejection_reason = ?, updated_at = ?
          WHERE workspace_id = ? AND plan_id = ? AND status = 'staged' AND plan_version = ?`)
        .bind(principal.id, decidedAt, input.reason?.trim() || null, decidedAt, workspaceId, input.planId, input.expectedPlanVersion);
  try {
    await db.batch([guard.acquire, decisionStatement, audit.statement, guard.release]);
  } catch (error) {
    if (isMutationGuardFailure(error)) {
      const latest = await ownedPlan(db, workspaceId, input.planId, principal, now);
      await validateCurrentPlan(
        db,
        workspaceId,
        latest.row,
        latest.actions,
        latest.order,
        options?.now ?? new Date(),
      );
      throw new WorkflowError(409, 'STALE_PLAN', 'The plan or order changed before the page decision completed.', {
        resourceId: input.planId,
        requiredAction: 'Refresh the page and review the current plan state.',
        retryable: true,
      });
    }
    throw error;
  }
  const updated = await ownedPlan(db, workspaceId, input.planId, principal, now);
  return { plan: updated.plan, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

async function existingExecution(db: D1Database, workspaceId: string, planId: string, idempotencyKey: string) {
  return db
    .prepare(`SELECT execution_id FROM resolution_executions
      WHERE workspace_id = ? AND (plan_id = ? OR idempotency_key = ?) LIMIT 1`)
    .bind(workspaceId, planId, idempotencyKey)
    .first<{ execution_id: string }>();
}

function duplicateExecutionError(planId: string, executionId?: string) {
  return new WorkflowError(409, 'DUPLICATE_EXECUTION', 'This plan was already applied. No second return or exchange was created.', {
    resourceId: planId,
    requiredAction: 'Read the plan to inspect the existing simulated result.',
    details: executionId ? { existingResolutionId: executionId } : undefined,
  });
}

export async function applyApprovedResolution(
  principal: Principal,
  input: { planId: string; expectedPlanVersion: number; idempotencyKey: string },
  options?: { now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  const duplicate = await existingExecution(db, workspaceId, input.planId, input.idempotencyKey);
  if (duplicate) throw duplicateExecutionError(input.planId, duplicate.execution_id);
  const current = await ownedPlan(db, workspaceId, input.planId, principal, now);
  if (current.row.status === 'applied') throw duplicateExecutionError(input.planId);
  if (current.row.status === 'rejected') {
    throw new WorkflowError(409, 'PLAN_REJECTED', 'The shopper rejected this plan, so it cannot be applied.', {
      resourceId: input.planId,
      requiredAction: 'Stage a new plan and ask the shopper to review it.',
    });
  }
  if (current.row.status !== 'approved') {
    throw new WorkflowError(409, 'APPROVAL_REQUIRED', 'The exact plan must be approved on the ordinary page before apply.', {
      resourceId: input.planId,
      currentVersion: planVersionLabel(current.row.plan_version),
      requiredAction: 'Ask the shopper to review and approve this plan on the page.',
    });
  }
  if (current.row.plan_version !== input.expectedPlanVersion || current.row.approved_plan_version !== input.expectedPlanVersion) {
    throw new WorkflowError(409, 'STALE_PLAN', 'The approved plan version does not match the requested version.', {
      resourceId: input.planId,
      currentVersion: planVersionLabel(current.row.plan_version),
      requiredAction: 'Read the approved plan and use its exact current version.',
    });
  }
  const calculation = await validateCurrentPlan(db, workspaceId, current.row, current.actions, current.order, now);
  const sourceState = await sourceStateFromDb(db, workspaceId, current.order, now);
  if (calculation.blockedItems.length > 0) {
    throw new WorkflowError(422, 'INVALID_INPUT', 'A plan with blocked items cannot be applied.', {
      resourceId: input.planId,
      requiredAction: 'Stage and approve a plan with no blocked items.',
    });
  }

  const appliedAt = now.toISOString();
  const orderVersionBefore = current.row.expected_order_version;
  const orderVersionAfter = orderVersionBefore + 1;
  const executionId = `RES-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const actionable = calculation.itemResolutions.filter((resolution) => resolution.resolvedOutcome === 'refund' || resolution.resolvedOutcome === 'exchange');
  const firstSequence = await nextAuditSequence(db, workspaceId, actionable.length + 1);
  const actionHashes = await Promise.all(actionable.map((resolution) => hashArguments({
    planId: input.planId,
    itemId: resolution.itemId,
    outcome: resolution.resolvedOutcome,
  })));
  const actionAudits = actionable.map((resolution, index) => auditStatement(db, workspaceId, firstSequence + index, {
    eventType: current.order.source.mode === 'synthetic'
      ? resolution.resolvedOutcome === 'refund' ? 'synthetic_refund_pending' : 'synthetic_exchange_reserved'
      : resolution.resolvedOutcome === 'refund' ? 'shopify_simulated_refund_pending' : 'shopify_simulated_exchange_reserved',
    toolName: 'apply_approved_resolution',
    resourceType: 'order_item',
    resourceId: resolution.itemId,
    resourceVersionBefore: resolution.itemVersion,
    resourceVersionAfter: `item-v${Number(resolution.itemVersion.replace('item-v', '')) + 1}`,
    actorId: principal.id,
    argumentsHash: actionHashes[index],
    details: {
      outcome: resolution.resolvedOutcome,
      refundAmount: resolution.refundAmount,
      exchangeVariant: resolution.exchangeVariantLabel,
      simulated: true,
    },
    createdAt: appliedAt,
  }));
  const applyAudit = auditStatement(db, workspaceId, firstSequence + actionable.length, {
    eventType: 'resolution_applied',
    toolName: 'apply_approved_resolution',
    resourceType: 'resolution_plan',
    resourceId: input.planId,
    resourceVersionBefore: planVersionLabel(input.expectedPlanVersion),
    resourceVersionAfter: planVersionLabel(input.expectedPlanVersion),
    actorId: principal.id,
    argumentsHash: await hashArguments(input),
    details: {
      executionId,
      orderVersionBefore,
      orderVersionAfter,
      sourceMode: current.order.source.mode,
      executionMode: 'simulated_only',
      simulated: true,
    },
    createdAt: appliedAt,
  });
  const auditEventIds = [...actionAudits.map((audit) => audit.eventId), applyAudit.eventId];
  const exchange = calculation.itemResolutions.find((resolution) => resolution.resolvedOutcome === 'exchange');
  const result: AppliedResolution = {
    resolutionId: executionId,
    status: 'applied',
    appliedAt,
    orderVersionBefore: orderVersionLabel(orderVersionBefore),
    orderVersionAfter: orderVersionLabel(orderVersionAfter),
    refundPending: formatMoney(parseMoney(calculation.totalRefund)),
    exchangeReserved: exchange?.exchangeVariantLabel ?? null,
    dropOffMethod: calculation.returnMethod?.label ?? null,
    qrCodeReference: calculation.returnMethod?.type === 'free_dropoff' ? 'AAM-QR-2048' : null,
    auditEventIds,
    sourceMode: current.order.source.mode,
    executionMode: 'simulated_only',
    simulatedOnly: true,
  };
  const itemChecks = current.order.items.map(() => `EXISTS (
    SELECT 1 FROM order_items WHERE workspace_id = ? AND order_id = ? AND item_id = ? AND item_version = ?
  )`).join(' AND ');
  const itemBindings = current.order.items.flatMap((item) => [
    workspaceId,
    current.row.order_id,
    item.itemId,
    Number(item.itemVersion.replace('item-v', '')),
  ]);
  const contentGuard = immutablePlanGuard(workspaceId, current.row, current.actions);
  const guardAt = options?.now ? appliedAt : new Date().toISOString();
  const guard = mutationGuard(
    db,
    workspaceId,
    appliedAt,
    `EXISTS (
        SELECT 1 FROM resolution_plans
        WHERE workspace_id = ? AND plan_id = ? AND status = 'approved' AND plan_version = ?
          AND approved_plan_version = ? AND expected_order_version = ? AND policy_version = ? AND expires_at > ?
      )
      AND NOT EXISTS (
        SELECT 1 FROM resolution_executions WHERE workspace_id = ? AND (plan_id = ? OR idempotency_key = ?)
      )
      AND EXISTS (SELECT 1 FROM orders WHERE workspace_id = ? AND order_id = ? AND order_version = ?)
      AND EXISTS (SELECT 1 FROM return_policies WHERE workspace_id = ? AND policy_version = ? AND rules_json = ?)
      AND (SELECT COUNT(*) FROM return_policies WHERE workspace_id = ?) = 1
      AND ${itemChecks}
      AND ${contentGuard.sql}`,
    [
      workspaceId,
      input.planId,
      input.expectedPlanVersion,
      input.expectedPlanVersion,
      orderVersionBefore,
      sourceState.policyVersion,
      guardAt,
      workspaceId,
      input.planId,
      input.idempotencyKey,
      workspaceId,
      current.row.order_id,
      orderVersionBefore,
      workspaceId,
      sourceState.policyVersion,
      sourceState.policyRulesJson,
      workspaceId,
      ...itemBindings,
      ...contentGuard.bindings,
    ],
  );
  const itemUpdates = actionable.map((resolution) => {
    const returnStatus = resolution.resolvedOutcome === 'refund' ? 'refund_pending' : 'exchange_reserved';
    return db
      .prepare(`UPDATE order_items SET return_status = ?, exchange_variant_id = ?, item_version = item_version + 1,
          updated_at = ?
        WHERE workspace_id = ? AND order_id = ? AND item_id = ? AND item_version = ?`)
      .bind(
        returnStatus,
        resolution.exchangeVariantId,
        appliedAt,
        workspaceId,
        current.row.order_id,
        resolution.itemId,
        Number(resolution.itemVersion.replace('item-v', '')),
      );
  });
  try {
    await db.batch([
      guard.acquire,
      db
        .prepare(`UPDATE orders SET order_version = order_version + 1, status = 'resolution_applied', updated_at = ?
          WHERE workspace_id = ? AND order_id = ? AND order_version = ?`)
        .bind(appliedAt, workspaceId, current.row.order_id, orderVersionBefore),
      ...itemUpdates,
      db
        .prepare(`UPDATE resolution_actions SET status = 'applied', applied_at = ?
          WHERE workspace_id = ? AND plan_id = ? AND status IN ('planned', 'blocked')`)
        .bind(appliedAt, workspaceId, input.planId),
      db
        .prepare(`UPDATE resolution_plans SET status = 'applied', applied_at = ?, updated_at = ?
          WHERE workspace_id = ? AND plan_id = ? AND status = 'approved' AND plan_version = ?`)
        .bind(appliedAt, appliedAt, workspaceId, input.planId, input.expectedPlanVersion),
      db
        .prepare(`INSERT INTO resolution_executions
          (workspace_id, execution_id, plan_id, idempotency_key, order_version_before, order_version_after,
            status, result_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, 'applied', ?, ?)`)
        .bind(
          workspaceId,
          executionId,
          input.planId,
          input.idempotencyKey,
          orderVersionBefore,
          orderVersionAfter,
          JSON.stringify(result),
          appliedAt,
        ),
      ...actionAudits.map((audit) => audit.statement),
      applyAudit.statement,
      guard.release,
    ]);
  } catch (error) {
    const after = await existingExecution(db, workspaceId, input.planId, input.idempotencyKey);
    if (after || (error instanceof Error && /resolution_executions.*UNIQUE|UNIQUE constraint failed/i.test(error.message))) {
      throw duplicateExecutionError(input.planId, after?.execution_id);
    }
    if (isMutationGuardFailure(error)) {
      const latest = await ownedPlan(db, workspaceId, input.planId, principal, now);
      if (latest.row.status === 'applied') throw duplicateExecutionError(input.planId);
      if (latest.row.status === 'rejected') {
        throw new WorkflowError(409, 'PLAN_REJECTED', 'The shopper rejected this plan, so it cannot be applied.', {
          resourceId: input.planId,
          requiredAction: 'Stage a new plan and ask the shopper to review it.',
        });
      }
      if (latest.row.plan_version !== input.expectedPlanVersion || latest.row.approved_plan_version !== input.expectedPlanVersion) {
        throw new WorkflowError(409, 'STALE_PLAN', 'The approved plan version changed before apply completed.', {
          resourceId: input.planId,
          currentVersion: planVersionLabel(latest.row.plan_version),
          requiredAction: 'Read the approved plan and use its exact current version.',
        });
      }
      await validateCurrentPlan(db, workspaceId, latest.row, latest.actions, latest.order, options?.now ?? new Date());
      throw new WorkflowError(409, 'STALE_ORDER', 'The plan, order, or idempotency state changed before apply completed.', {
        resourceId: input.planId,
        requiredAction: 'Read the current order and plan before trying again.',
        retryable: true,
      });
    }
    throw error;
  }
  return { result, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function makeOrderStale(
  principal: Principal,
  input: { idempotencyKey: string },
  options?: { now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId, source } = await readyRepository(principal, now);
  if (source.kind !== 'synthetic') {
    throw new WorkflowError(403, 'UNAUTHORIZED', 'Synthetic state-change controls are unavailable for a Shopify development source.', {
      requiredAction: 'Use the Shopify development source read path instead of synthetic test controls.',
    });
  }
  const createdAt = now.toISOString();
  const eventKey = `stale_order:${input.idempotencyKey}`;
  const existing = await existingDemoControlKey(db, workspaceId, eventKey);
  if (existing) throw duplicateExecutionError(SYNTHETIC_ORDER_ID);
  const controlCapacity = await demoControlCapacity(db, workspaceId);
  if (demoControlCapacityReached(controlCapacity)) throw demoControlLimitError();
  const { row } = await ownedOrder(db, workspaceId, SYNTHETIC_ORDER_ID, now);
  const sequence = await nextAuditSequence(db, workspaceId);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: 'synthetic_order_state_changed',
    resourceType: 'order',
    resourceId: SYNTHETIC_ORDER_ID,
    resourceVersionBefore: orderVersionLabel(row.order_version),
    resourceVersionAfter: orderVersionLabel(row.order_version + 1),
    actorId: principal.id,
    details: { scenario: 'stale_plan_test', simulated: true },
    createdAt,
  });
  const guard = mutationGuard(
    db,
    workspaceId,
    createdAt,
    `NOT EXISTS (SELECT 1 FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = ?)
      AND NOT EXISTS (SELECT 1 FROM demo_control_saturation WHERE workspace_id = ?)
      AND (SELECT COUNT(*) FROM demo_control_idempotency WHERE workspace_id = ?) < ${MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE}
      AND EXISTS (SELECT 1 FROM orders WHERE workspace_id = ? AND order_id = ? AND order_version = ?)`,
    [workspaceId, eventKey, workspaceId, workspaceId, workspaceId, SYNTHETIC_ORDER_ID, row.order_version],
  );
  try {
    await db.batch([
      guard.acquire,
      db
        .prepare('UPDATE orders SET order_version = order_version + 1, updated_at = ? WHERE workspace_id = ? AND order_id = ? AND order_version = ?')
        .bind(createdAt, workspaceId, SYNTHETIC_ORDER_ID, row.order_version),
      db
        .prepare(`INSERT INTO demo_control_idempotency (workspace_id, event_key, event_type, created_at)
          VALUES (?, ?, 'stale_plan_test', ?)`)
        .bind(workspaceId, eventKey, createdAt),
      db
        .prepare(`INSERT INTO demo_events (workspace_id, event_key, event_type, created_at)
          VALUES (?, ?, 'stale_plan_test', ?)`)
        .bind(workspaceId, eventKey, createdAt),
      audit.statement,
      guard.release,
    ]);
  } catch (error) {
    if (isDemoControlLimitFailure(error)) throw demoControlLimitError();
    if (isMutationGuardFailure(error)) {
      const repeated = await existingDemoControlKey(db, workspaceId, eventKey);
      if (repeated) throw duplicateExecutionError(SYNTHETIC_ORDER_ID);
      const currentControlCapacity = await demoControlCapacity(db, workspaceId);
      if (demoControlCapacityReached(currentControlCapacity)) throw demoControlLimitError();
      throw new WorkflowError(409, 'STALE_ORDER', 'The synthetic order changed before the test scenario completed.', {
        resourceId: SYNTHETIC_ORDER_ID,
        requiredAction: 'Refresh the page before running another stale-state test.',
      });
    }
    throw error;
  }
  return { changed: true as const, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function resetDemoWorkspace(
  principal: Principal,
  input: { idempotencyKey: string },
  options?: { now?: Date },
) {
  const now = options?.now ?? new Date();
  const { db, workspaceId, source } = await readyRepository(principal, now);
  if (source.kind !== 'synthetic') {
    throw new WorkflowError(403, 'UNAUTHORIZED', 'Synthetic reset controls are unavailable for a Shopify development source.', {
      requiredAction: 'Use a synthetic source before running the reset control.',
    });
  }
  const createdAt = now.toISOString();
  const eventKey = `reset:${input.idempotencyKey}`;
  const existing = await existingDemoControlKey(db, workspaceId, eventKey);
  if (existing) {
    return {
      reset: true as const,
      repeated: true as const,
      workspace: await snapshotFromDb(db, workspaceId, principal, now),
    };
  }
  const controlCapacity = await demoControlCapacity(db, workspaceId);
  if (demoControlCapacityReached(controlCapacity)) throw demoControlLimitError();
  const sequence = await nextAuditSequence(db, workspaceId);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: 'demo_reset',
    resourceType: 'workspace',
    resourceId: SYNTHETIC_ORDER_ID,
    actorId: principal.id,
    details: { orderVersion: orderVersionLabel(1), records: 3, simulated: true },
    createdAt,
  });
  const guard = mutationGuard(
    db,
    workspaceId,
    createdAt,
    `NOT EXISTS (SELECT 1 FROM demo_control_idempotency WHERE workspace_id = ? AND event_key = ?)
      AND NOT EXISTS (SELECT 1 FROM demo_control_saturation WHERE workspace_id = ?)
      AND (SELECT COUNT(*) FROM demo_control_idempotency WHERE workspace_id = ?) < ${MAX_DEMO_CONTROL_KEYS_PER_WORKSPACE}`,
    [workspaceId, eventKey, workspaceId, workspaceId],
  );
  try {
    await db.batch([
      guard.acquire,
      db.prepare('DELETE FROM resolution_actions WHERE workspace_id = ?').bind(workspaceId),
      db.prepare('DELETE FROM resolution_executions WHERE workspace_id = ?').bind(workspaceId),
      db.prepare('DELETE FROM resolution_plans WHERE workspace_id = ?').bind(workspaceId),
      db.prepare('DELETE FROM order_items WHERE workspace_id = ?').bind(workspaceId),
      db.prepare('DELETE FROM orders WHERE workspace_id = ?').bind(workspaceId),
      db.prepare('DELETE FROM return_policies WHERE workspace_id = ?').bind(workspaceId),
      ...seedStatements(db, workspaceId, now),
      db
        .prepare(`INSERT INTO demo_control_idempotency (workspace_id, event_key, event_type, created_at)
          VALUES (?, ?, 'demo_reset', ?)`)
        .bind(workspaceId, eventKey, createdAt),
      db
        .prepare(`INSERT INTO demo_events (workspace_id, event_key, event_type, created_at)
          VALUES (?, ?, 'demo_reset', ?)`)
        .bind(workspaceId, eventKey, createdAt),
      audit.statement,
      guard.release,
    ]);
  } catch (error) {
    if (isDemoControlLimitFailure(error)) throw demoControlLimitError();
    if (isMutationGuardFailure(error)) {
      const repeated = await existingDemoControlKey(db, workspaceId, eventKey);
      if (repeated) {
        return {
          reset: true as const,
          repeated: true as const,
          workspace: await snapshotFromDb(db, workspaceId, principal, now),
        };
      }
      const currentControlCapacity = await demoControlCapacity(db, workspaceId);
      if (demoControlCapacityReached(currentControlCapacity)) throw demoControlLimitError();
    }
    throw error;
  }
  return { reset: true as const, workspace: await snapshotFromDb(db, workspaceId, principal, now) };
}

export async function recordRejectedOperation(
  principal: Principal,
  input: { operation: string; code: string; resourceId?: string | null; toolName?: string | null },
) {
  const now = new Date();
  const { db, workspaceId } = await readyRepository(principal, now);
  const resourceId = canonicalAuditResourceId(input.resourceId);
  const sequence = await nextAuditSequence(db, workspaceId);
  const audit = auditStatement(db, workspaceId, sequence, {
    eventType: 'workflow_rejected',
    toolName: input.toolName ?? null,
    resourceType: resourceId ? 'workflow_resource' : 'workspace',
    resourceId,
    actorId: principal.id,
    outcome: 'rejected',
    details: { operation: input.operation, code: input.code },
    createdAt: now.toISOString(),
  });
  await audit.statement.run();
}
