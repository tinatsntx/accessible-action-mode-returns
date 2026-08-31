import type {
  CommerceItemEligibility,
  CommerceItemReference,
  CommerceOrderRead,
  CommerceOptionsRead,
  CommerceProviderMetadata,
  CommerceReturnCalculation,
  CommerceSource,
  CommerceSourceContext,
  ExchangeCalculationItem,
  ReturnCalculationItem,
  ReturnCalculationRequest,
} from './source';
import { CommerceSourceError } from './source';
import type {
  CommerceSourceIndicator,
  ExchangeVariant,
  ItemOptions,
  Order,
  ReturnExchangeOptions,
} from '../contracts';
import { ITEM_IDS } from '../policy';

/** The API version is pinned so a schema change cannot silently alter policy. */
export const SHOPIFY_ADMIN_API_VERSION = '2026-07' as const;
export const VERIFIED_SHOPIFY_DEVELOPMENT_STORE = 'aam-returns-test.myshopify.com' as const;
export const SHOPIFY_FIXTURE_ORDER_ID = 'AAM-2048' as const;
export const SHOPIFY_FIXTURE_TAG = 'aam-test-fixture' as const;
export const SHOPIFY_ADMIN_POLICY_VERSION = `shopify-admin-${SHOPIFY_ADMIN_API_VERSION}` as const;
/** Bound every Shopify request, including streaming the response body. */
export const SHOPIFY_HTTP_TIMEOUT_MS = 15_000 as const;
/** The fixed fixture is small; reject larger upstream JSON before parsing it. */
export const SHOPIFY_MAX_RESPONSE_BYTES = 1_048_576 as const;
/** Shopify does not expose the merchant's deadline/drop-off policy through
 * the read fields used here. The adapter therefore labels its tiny local
 * demo policy explicitly instead of presenting it as Shopify-authored. */
export const SHOPIFY_POLICY_VERSION = `${SHOPIFY_ADMIN_POLICY_VERSION}+aam-demo-policy-v1` as const;

/** Backward-compatible name for callers that already imported the old
 * sentinel. The value is intentionally empty, never a fake date. */
export const SHOPIFY_UNKNOWN_RETURN_DEADLINE = '' as const;

export const SHOPIFY_DEMO_DROP_OFF_OPTIONS = [
  {
    methodId: 'qr-dropoff-free' as const,
    type: 'free_dropoff' as const,
    label: 'Free QR drop-off (simulated demo)',
    description: 'A local demo method; Shopify Admin did not provide a merchant drop-off method.',
    fee: '0.00',
  },
] as const;

export const SHOPIFY_SOURCE: CommerceSourceIndicator = {
  mode: 'shopify_development',
  label: 'Shopify development store',
  authoritativeRead: 'shopify_admin_graphql',
  executionMode: 'simulated_only',
};

export const SHOPIFY_FIXTURE_SKUS = {
  jacket: 'AAM-JACKET-MID-M',
  shoes: 'AAM-SHOE-STONE-085',
  shoesSize9: 'AAM-SHOE-STONE-090',
  coffee: 'AAM-COFFEE-BLACK',
} as const;

type JsonRecord = Record<string, unknown>;

type ShopifyMoney = {
  amount?: unknown;
  currencyCode?: unknown;
};

type ShopifyMoneyBag = {
  shopMoney?: ShopifyMoney;
};

type ShopifyProduct = {
  id?: unknown;
  tags?: unknown;
  variants?: { nodes?: unknown };
};

type ShopifyVariant = {
  id?: unknown;
  title?: unknown;
  sku?: unknown;
  price?: unknown;
  inventoryQuantity?: unknown;
  availableForSale?: unknown;
  selectedOptions?: unknown;
};

type ShopifyLineItem = {
  id?: unknown;
  sku?: unknown;
  quantity?: unknown;
  currentQuantity?: unknown;
  refundableQuantity?: unknown;
  unfulfilledQuantity?: unknown;
  originalUnitPriceSet?: ShopifyMoneyBag;
  variant?: (ShopifyVariant & { product?: ShopifyProduct | null }) | null;
};

type ShopifyOrder = {
  id?: unknown;
  name?: unknown;
  test?: unknown;
  tags?: unknown;
  currencyCode?: unknown;
  displayFinancialStatus?: unknown;
  displayFulfillmentStatus?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  lineItems?: { nodes?: unknown };
};

type ReturnableFulfillmentLine = {
  quantity?: unknown;
  fulfillmentLineItem?: {
    id?: unknown;
    lineItem?: { id?: unknown } | null;
  } | null;
};

type ReturnableFulfillment = {
  id?: unknown;
  fulfillment?: { id?: unknown; status?: unknown; displayStatus?: unknown; deliveredAt?: unknown } | null;
  returnableFulfillmentLineItems?: { nodes?: unknown };
};

type CalculatedReturnLine = {
  quantity?: unknown;
  fulfillmentLineItem?: { id?: unknown } | null;
  subtotalSet?: ShopifyMoneyBag;
  totalTaxSet?: ShopifyMoneyBag;
};

type CalculatedExchangeLine = {
  quantity?: unknown;
  variant?: { id?: unknown; sku?: unknown } | null;
  subtotalSet?: ShopifyMoneyBag;
  totalTaxSet?: ShopifyMoneyBag;
};

type FetchImplementation = typeof fetch;

type ReturnableLine = {
  fulfillmentLineItemId: string;
  quantity: number;
};

type ReturnableSnapshot = {
  byLineItemId: Map<string, ReturnableLine[]>;
  itemReferences: Record<string, CommerceItemReference>;
};

class ShopifyResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShopifyResponseError';
  }
}

class ShopifyRequestInterruptedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShopifyRequestInterruptedError';
  }
}

class ShopifyHttpStatusError extends Error {
  constructor(readonly status: number) {
    super('Shopify returned a non-success HTTP status.');
    this.name = 'ShopifyHttpStatusError';
  }
}

type DeadlineOperation<T> = (signal: AbortSignal) => Promise<T>;
const operationDeadlineSignals = new WeakSet<AbortSignal>();

/**
 * Combine the caller's cancellation with a hard deadline and keep that
 * deadline active while the response body is being consumed. The operation
 * is raced as well as signalled so a non-compliant injected fetch cannot hang
 * a request forever.
 */
function withShopifyRequestDeadline<T>(callerSignal: AbortSignal | undefined, operation: DeadlineOperation<T>): Promise<T> {
  const controller = new AbortController();
  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let rejectCallerAbort!: (reason?: unknown) => void;
  const callerAbort = new Promise<never>((_, reject) => {
    rejectCallerAbort = reject;
  });
  const abort = () => {
    if (settled) return;
    controller.abort();
    queueMicrotask(() => rejectCallerAbort(new ShopifyRequestInterruptedError('Shopify request was aborted.')));
  };
  if (callerSignal) {
    if (callerSignal.aborted) abort();
    else callerSignal.addEventListener('abort', abort, { once: true });
  }
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      if (settled) return;
      controller.abort();
      queueMicrotask(() => reject(new ShopifyRequestInterruptedError('Shopify request timed out.')));
    }, SHOPIFY_HTTP_TIMEOUT_MS);
  });
  const operationPromise = controller.signal.aborted
    ? Promise.reject(new ShopifyRequestInterruptedError('Shopify request was aborted.'))
    : Promise.resolve().then(() => operation(controller.signal));
  return Promise.race([operationPromise, callerAbort, timeout]).finally(() => {
    settled = true;
    if (timeoutId !== undefined) clearTimeout(timeoutId);
    callerSignal?.removeEventListener('abort', abort);
  });
}

function withShopifyOperationDeadline<T>(callerSignal: AbortSignal | undefined, operation: DeadlineOperation<T>): Promise<T> {
  return withShopifyRequestDeadline(callerSignal, (operationSignal) => {
    operationDeadlineSignals.add(operationSignal);
    return operation(operationSignal);
  });
}

function waitForCallerAbort<T>(promise: Promise<T>, callerSignal?: AbortSignal): Promise<T> {
  if (!callerSignal) return promise;
  if (callerSignal.aborted) return Promise.reject(new ShopifyRequestInterruptedError('Shopify request was aborted.'));
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const cleanup = () => callerSignal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new ShopifyRequestInterruptedError('Shopify request was aborted.'));
    };
    callerSignal.addEventListener('abort', onAbort, { once: true });
    promise.then((value) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    }, (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    });
  });
}

function readWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new ShopifyRequestInterruptedError('Shopify response reading was aborted.'));
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      reject(new ShopifyRequestInterruptedError('Shopify response reading was aborted.'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then((value) => {
      cleanup();
      resolve(value);
    }, (error: unknown) => {
      cleanup();
      reject(error);
    });
  });
}

async function readJsonResponse(response: Response, signal: AbortSignal): Promise<unknown> {
  const contentLength = response.headers.get('content-length');
  if (contentLength !== null) {
    const declaredLength = contentLength.trim();
    if (!/^\d+$/.test(declaredLength)) {
      cancelResponseBody(response);
      throw new ShopifyResponseError('Shopify returned an invalid response length.');
    }
    if (BigInt(declaredLength) > BigInt(SHOPIFY_MAX_RESPONSE_BYTES)) {
      cancelResponseBody(response);
      throw new ShopifyResponseError('Shopify response exceeded the maximum allowed size.');
    }
  }
  const reader = response.body?.getReader();
  if (!reader) throw new ShopifyResponseError('Shopify returned no response body.');

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const chunk = await readWithAbort(reader.read(), signal);
      if (chunk.done) break;
      if (!chunk.value) throw new ShopifyResponseError('Shopify returned an invalid response body.');
      totalBytes += chunk.value.byteLength;
      if (totalBytes > SHOPIFY_MAX_RESPONSE_BYTES) {
        throw new ShopifyResponseError('Shopify response exceeded the maximum allowed size.');
      }
      chunks.push(chunk.value);
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ShopifyResponseError('Shopify returned an unreadable response.');
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ShopifyResponseError('Shopify returned an unreadable response.');
  }
}

function cancelResponseBody(response: Response): void {
  const reader = response.body?.getReader();
  if (!reader) return;
  try {
    // Do not await an untrusted upstream stream's cancellation promise. The
    // request deadline still bounds the surrounding operation, while the
    // reader is released immediately after cancellation is requested.
    void reader.cancel().catch(() => undefined);
  } catch {
    // The status error remains the only error exposed to the caller.
  } finally {
    reader.releaseLock();
  }
}

const FIXTURE_ITEMS = [
  {
    sku: SHOPIFY_FIXTURE_SKUS.jacket,
    itemId: ITEM_IDS.jacket,
    title: 'Blue field jacket',
    variantTitle: 'Midnight blue · Medium',
    unitPriceMinor: 7400,
  },
  {
    sku: SHOPIFY_FIXTURE_SKUS.shoes,
    itemId: ITEM_IDS.shoes,
    title: 'Everyday running shoes',
    variantTitle: 'Stone · Size 8.5',
    unitPriceMinor: 9600,
  },
  {
    sku: SHOPIFY_FIXTURE_SKUS.coffee,
    itemId: ITEM_IDS.coffee,
    title: 'Countertop coffee maker',
    variantTitle: 'Matte black',
    unitPriceMinor: 11900,
  },
] as const;

const REQUIRED_TAGS = [SHOPIFY_FIXTURE_TAG, 'accessible-action-mode'] as const;
const SHOPIFY_ORDER_SEARCH = `tag:${SHOPIFY_FIXTURE_TAG} test:true`;

const SHOP_GATE_QUERY = `
  query AamReturnsShopGate {
    shop { plan { partnerDevelopment } }
  }
`;

const ORDER_FIELDS = `
  id
  name
  test
  tags
  currencyCode
  displayFinancialStatus
  displayFulfillmentStatus
  createdAt
  updatedAt
  lineItems(first: 50) {
    nodes {
      id
      sku
      quantity
      currentQuantity
      refundableQuantity
      unfulfilledQuantity
      originalUnitPriceSet { shopMoney { amount currencyCode } }
      variant {
        id
        title
        sku
        product { id tags }
      }
    }
  }
`;

const ORDER_BY_ID_QUERY = `
  query AamReturnsFixtureOrder($id: ID!) {
    order(id: $id) {${ORDER_FIELDS}}
  }
`;

const ORDER_SEARCH_QUERY = `
  query AamReturnsFixtureOrders($query: String!) {
    orders(first: 20, query: $query, sortKey: CREATED_AT, reverse: true) {
      nodes {${ORDER_FIELDS}}
    }
  }
`;

const RETURNABLE_FULFILLMENTS_QUERY = `
  query AamReturnsReturnableFulfillments($orderId: ID!) {
    returnableFulfillments(orderId: $orderId, first: 50) {
      nodes {
        id
        fulfillment { id status displayStatus deliveredAt }
        returnableFulfillmentLineItems(first: 50) {
          nodes {
            quantity
            fulfillmentLineItem { id lineItem { id } }
          }
        }
      }
    }
  }
`;

const PRODUCT_VARIANTS_QUERY = `
  query AamReturnsReplacementVariants($productId: ID!) {
    product(id: $productId) {
      id
      tags
      variants(first: 50) {
        nodes { id title sku price inventoryQuantity availableForSale selectedOptions { name value } }
      }
    }
  }
`;

const RETURN_CALCULATE_QUERY = `
  query AamReturnsCalculate($input: CalculateReturnInput!) {
    returnCalculate(input: $input) {
      id
      returnLineItems {
        quantity
        fulfillmentLineItem { id }
        subtotalSet { shopMoney { amount currencyCode } }
        totalTaxSet { shopMoney { amount currencyCode } }
      }
      exchangeLineItems {
        quantity
        variant { id sku }
        subtotalSet { shopMoney { amount currencyCode } }
        totalTaxSet { shopMoney { amount currencyCode } }
      }
      returnShippingFee { id amountSet { shopMoney { amount currencyCode } } }
    }
  }
`;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function arrayField(value: unknown, message: string): unknown[] {
  if (!Array.isArray(value)) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', message);
  return value;
}

function safeString(value: unknown, message: string, maxLength = 512) {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', message);
  }
  return value;
}

function gid(value: unknown, resource: string) {
  const result = safeString(value, 'The Shopify fixture returned an invalid resource ID.');
  const numericIdentifier = '[1-9]\\d*';
  const uuidIdentifier = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
  const identifier = resource === 'CalculatedReturn'
    ? `(?:${numericIdentifier}|${uuidIdentifier})`
    : numericIdentifier;
  if (!new RegExp(`^gid://shopify/${resource}/${identifier}$`).test(result)) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an unexpected resource ID.');
  }
  return result;
}

function normalizeDomain(value: string) {
  const normalized = value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
  const domain = normalized.endsWith('.myshopify.com') ? normalized : `${normalized}.myshopify.com`;
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) {
    throw new CommerceSourceError('SHOPIFY_CONFIGURATION_INVALID', 'Shopify development store configuration is invalid.');
  }
  if (domain !== VERIFIED_SHOPIFY_DEVELOPMENT_STORE) {
    throw new CommerceSourceError('SHOPIFY_STORE_NOT_ALLOWED', 'Only the verified AAM Returns Test development store is allowed.');
  }
  return domain;
}

function currentDate(context?: CommerceSourceContext) {
  if (context?.now instanceof Date && Number.isFinite(context.now.getTime())) return context.now;
  return new Date();
}

function moneyMinor(value: unknown) {
  const amount = safeString(value, 'The Shopify fixture returned an invalid money amount.', 64);
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned unsupported money precision.');
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0') || 0);
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > 2_000_000_000) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an unsafe money amount.');
  }
  return minor;
}

function signedMoneyMinor(value: unknown) {
  const amount = safeString(value, 'The Shopify fixture returned an invalid money amount.', 64);
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned unsupported money precision.');
  const minor = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0') || 0);
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > 2_000_000_000) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an unsafe money amount.');
  }
  return match[1] === '-' ? -minor : minor;
}

function moneyText(minor: number) {
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > 2_000_000_000) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an unsafe money total.');
  }
  return (minor / 100).toFixed(2);
}

function moneyBagMinor(value: unknown) {
  if (!isRecord(value) || !isRecord(value.shopMoney) || value.shopMoney.currencyCode !== 'USD') {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture must use USD shop money.');
  }
  return moneyMinor(value.shopMoney.amount);
}

function signedMoneyBagMinor(value: unknown) {
  if (!isRecord(value) || !isRecord(value.shopMoney) || value.shopMoney.currencyCode !== 'USD') {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture must use USD shop money.');
  }
  return signedMoneyMinor(value.shopMoney.amount);
}

function integer(value: unknown, message: string, min = 0, max = 20) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', message);
  }
  return value;
}

function hasRequiredTags(value: unknown) {
  const tags = arrayField(value, 'The Shopify fixture returned invalid tags.');
  return REQUIRED_TAGS.every((tag) => tags.some((candidate) => candidate === tag));
}

function revisionNumber(updatedAt: string) {
  const timestamp = Date.parse(updatedAt);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an invalid update timestamp.');
  }
  return Math.max(1, Math.floor(timestamp / 1000));
}

function orderAlias(name: string) {
  return name.replace(/^#/, '');
}

function assertItemIds(order: Order, itemIds: readonly string[]) {
  if (itemIds.length < 1 || itemIds.length > 20 || new Set(itemIds).size !== itemIds.length) {
    throw new CommerceSourceError('INVALID_INPUT', 'At least one unique item ID is required.');
  }
  const known = new Set(order.items.map((item) => item.itemId));
  if (itemIds.some((itemId) => !known.has(itemId))) {
    throw new CommerceSourceError('INVALID_INPUT', 'An item ID is outside the authenticated order.');
  }
}

function assertShopifyOrder(order: CommerceOrderRead) {
  if (order.provider.provider !== 'shopify_development' || order.provider.fixtureVerified !== true) {
    throw new CommerceSourceError('ORDER_NOT_FOUND', 'The verified Shopify development fixture was not found.');
  }
  gid(order.provider.providerOrderId, 'Order');
  if (order.order.orderId !== SHOPIFY_FIXTURE_ORDER_ID) {
    throw new CommerceSourceError('ORDER_NOT_FOUND', 'The verified Shopify development fixture was not found.');
  }
}

function mapShopifyOrder(raw: ShopifyOrder, now: Date): CommerceOrderRead {
  if (!isRecord(raw)) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an invalid order object.');
  }
  const providerOrderId = gid(raw.id, 'Order');
  const providerOrderName = safeString(raw.name, 'The Shopify fixture returned an invalid order name.', 128);
  if (orderAlias(providerOrderName) !== SHOPIFY_FIXTURE_ORDER_ID || raw.test !== true || raw.displayFinancialStatus !== 'PAID'
    || raw.displayFulfillmentStatus !== 'FULFILLED'
    || !hasRequiredTags(raw.tags) || raw.currencyCode !== 'USD') {
    throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify order is not the verified fictional test fixture.');
  }
  const updatedAt = safeString(raw.updatedAt, 'The Shopify fixture returned no stable revision.', 64);
  const createdAt = safeString(raw.createdAt, 'The Shopify fixture returned no creation timestamp.', 64);
  if (!Number.isFinite(Date.parse(createdAt))) {
    throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture returned an invalid creation timestamp.');
  }
  const lines = arrayField(raw.lineItems?.nodes, 'The Shopify fixture returned no line items.') as ShopifyLineItem[];
  if (lines.length !== FIXTURE_ITEMS.length) {
    throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify order does not contain the exact AAM-2048 fixture.');
  }
  const bySku = new Map<string, ShopifyLineItem>();
  for (const line of lines) {
    const sku = safeString(line.sku, 'The Shopify fixture returned a line without a SKU.', 128);
    if (bySku.has(sku)) throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify fixture contains duplicate SKUs.');
    bySku.set(sku, line);
  }
  const orderVersion = `order-v${revisionNumber(updatedAt)}`;
  const itemReferences: Record<string, CommerceItemReference> = {};
  const items = FIXTURE_ITEMS.map((fixture) => {
    const line = bySku.get(fixture.sku);
    if (!line || line.sku !== fixture.sku || !line.variant || !line.variant.product || !hasRequiredTags(line.variant.product.tags)) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify order line is not a verified fictional product.');
    }
    if (line.variant.sku !== fixture.sku) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify order line variant does not match the verified fictional product.');
    }
    const providerItemId = gid(line.id, 'LineItem');
    const providerVariantId = gid(line.variant.id, 'ProductVariant');
    const providerProductId = gid(line.variant.product.id, 'Product');
    if (integer(line.quantity, 'The Shopify fixture returned an invalid quantity.', 1) !== 1
      || integer(line.currentQuantity, 'The Shopify fixture returned an invalid current quantity.') !== 1
      || integer(line.refundableQuantity, 'The Shopify fixture returned an invalid refundable quantity.', 1) !== 1
      || integer(line.unfulfilledQuantity, 'The Shopify fixture returned an invalid fulfillment quantity.') !== 0
      || moneyBagMinor(line.originalUnitPriceSet) !== fixture.unitPriceMinor) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify order line does not match the verified fixture.');
    }
    itemReferences[fixture.itemId] = {
      providerItemId,
      providerVariantId,
      providerProductId,
      fulfillmentLineItemIds: [],
    };
    return {
      itemId: fixture.itemId,
      title: fixture.title,
      variantTitle: fixture.variantTitle,
      unitPrice: moneyText(fixture.unitPriceMinor),
      quantity: 1,
      fulfillmentStatus: raw.displayFulfillmentStatus === 'FULFILLED' ? 'delivered' as const : 'in_transit' as const,
      // Admin returnable fulfillments do not expose a deadline. Keep the
      // domain field empty; provider.deadlineKnown is the authoritative flag.
      returnDeadline: SHOPIFY_UNKNOWN_RETURN_DEADLINE,
      returnStatus: 'none' as const,
      itemVersion: `item-v${revisionNumber(updatedAt)}`,
    };
  });
  if (new Set(items.map((item) => item.itemId)).size !== FIXTURE_ITEMS.length) {
    throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify fixture item identity is ambiguous.');
  }
  const order: Order = {
    orderId: SHOPIFY_FIXTURE_ORDER_ID,
    orderVersion,
    currency: 'USD',
    maskedRefundDestination: 'Original payment method (Shopify-managed)',
    status: 'delivered',
    items,
    existingReturns: [],
    generatedAt: now.toISOString(),
    source: SHOPIFY_SOURCE,
    readOnly: true,
  };
  const provider: CommerceProviderMetadata = {
    provider: 'shopify_development',
    source: SHOPIFY_SOURCE,
    providerOrderId,
    providerOrderName,
    providerRevision: `${updatedAt}:${providerOrderId}`,
    fixtureVerified: true,
    deadlineKnown: false,
  };
  return { order, provider, itemReferences };
}

class ShopifyAdminGraphqlClient {
  private readonly endpoint: string;
  private readonly tokenEndpoint: string;
  private accessToken: string | null = null;
  private accessTokenExpiresAt = 0;
  private accessTokenPromise: Promise<string> | null = null;

  constructor(
    storeDomain: string,
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly fetchImpl: FetchImplementation,
  ) {
    this.endpoint = `https://${storeDomain}/admin/api/${SHOPIFY_ADMIN_API_VERSION}/graphql.json`;
    this.tokenEndpoint = `https://${storeDomain}/admin/oauth/access_token`;
  }

  private async requestAccessToken(): Promise<string> {
    let payload: unknown;
    try {
      payload = await withShopifyRequestDeadline(undefined, async (requestSignal) => {
        const body = new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: this.clientId,
          client_secret: this.clientSecret,
        });
        const response = await this.fetchImpl(this.tokenEndpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'accept': 'application/json',
          },
          body,
          signal: requestSignal,
        });
        if (!response.ok) {
          cancelResponseBody(response);
          throw new ShopifyHttpStatusError(response.status);
        }
        return readJsonResponse(response, requestSignal);
      });
    } catch (error) {
      if (error instanceof ShopifyHttpStatusError) {
        throw new CommerceSourceError('SHOPIFY_AUTH_FAILED', 'Shopify authentication was rejected.', { retryable: error.status >= 500 });
      }
      if (error instanceof ShopifyResponseError) {
        throw new CommerceSourceError('SHOPIFY_AUTH_FAILED', 'Shopify authentication returned an unreadable response.');
      }
      throw new CommerceSourceError('SHOPIFY_AUTH_UNAVAILABLE', 'Shopify authentication could not be reached.', { retryable: true });
    }
    if (!isRecord(payload)) {
      throw new CommerceSourceError('SHOPIFY_AUTH_FAILED', 'Shopify authentication returned no access token.');
    }
    const accessToken = payload.access_token;
    const expiresIn = payload.expires_in;
    if (typeof accessToken !== 'string' || accessToken.length === 0 || accessToken.length > 4096 || /[\s\u0000-\u001f\u007f]/.test(accessToken)
      || typeof expiresIn !== 'number' || !Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 86_400) {
      throw new CommerceSourceError('SHOPIFY_AUTH_FAILED', 'Shopify authentication returned an invalid access token.');
    }
    this.accessToken = accessToken;
    this.accessTokenExpiresAt = Date.now() + expiresIn * 1000;
    return accessToken;
  }

  private async getAccessToken(signal?: AbortSignal): Promise<string> {
    if (signal?.aborted) {
      throw new CommerceSourceError('SHOPIFY_AUTH_UNAVAILABLE', 'Shopify authentication could not be reached.', { retryable: true });
    }
    if (this.accessToken && Date.now() < this.accessTokenExpiresAt - 60_000) return this.accessToken;
    const shared = this.accessTokenPromise ?? (() => {
      const pending = this.requestAccessToken();
      const next = pending.finally(() => {
        if (this.accessTokenPromise === next) this.accessTokenPromise = null;
      });
      // A caller may abort before the shared request settles. Keep its
      // rejection handled while allowing later callers to subscribe safely.
      void next.catch(() => undefined);
      this.accessTokenPromise = next;
      return next;
    })();
    try {
      return await waitForCallerAbort(shared, signal);
    } catch (error) {
      if (error instanceof ShopifyRequestInterruptedError) {
        throw new CommerceSourceError('SHOPIFY_AUTH_UNAVAILABLE', 'Shopify authentication could not be reached.', { retryable: true });
      }
      throw error;
    }
  }

  hasAccessToken() {
    return this.accessToken !== null && Date.now() < this.accessTokenExpiresAt;
  }

  async query<T>(query: string, variables: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const accessToken = await this.getAccessToken(signal);
    let payload: unknown;
    try {
      const request = async (requestSignal: AbortSignal) => {
        const response = await this.fetchImpl(this.endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'accept': 'application/json',
            'x-shopify-access-token': accessToken,
          },
          body: JSON.stringify({ query, variables }),
          signal: requestSignal,
        });
        if (!response.ok) {
          cancelResponseBody(response);
          throw new ShopifyHttpStatusError(response.status);
        }
        return readJsonResponse(response, requestSignal);
      };
      const operationBound = signal !== undefined && operationDeadlineSignals.has(signal);
      payload = operationBound
        ? await request(signal)
        : await withShopifyRequestDeadline(signal, request);
    } catch (error) {
      if (error instanceof ShopifyHttpStatusError) {
        throw new CommerceSourceError('SHOPIFY_UPSTREAM_UNAVAILABLE', 'Shopify rejected the read request.', { retryable: error.status >= 500 });
      }
      if (error instanceof ShopifyResponseError) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an unreadable response.', { retryable: true });
      }
      throw new CommerceSourceError('SHOPIFY_UPSTREAM_UNAVAILABLE', 'Shopify could not be reached.', { retryable: true });
    }
    if (!isRecord(payload)) {
      throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an invalid response envelope.');
    }
    if ('errors' in payload && payload.errors !== undefined && (!Array.isArray(payload.errors) || payload.errors.length > 0)) {
      throw new CommerceSourceError('SHOPIFY_GRAPHQL_ERROR', 'Shopify could not authorize or complete the read request.');
    }
    if (!('data' in payload) || !isRecord(payload.data)) {
      throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned no data for the read request.');
    }
    return payload.data as T;
  }
}

export type ShopifyDevelopmentSourceOptions = {
  storeDomain: string;
  clientId: string;
  clientSecret: string;
  expectedOrderGid?: string;
  /** An optional Shopify display name, normally the fixed AAM-2048 fixture. */
  expectedOrderName?: string;
  /** Injected only for deterministic tests; production uses global fetch. */
  fetchImpl?: FetchImplementation;
};

export class ShopifyDevelopmentCommerceSource implements CommerceSource {
  readonly kind = 'shopify_development' as const;
  readonly simulatedOnly = false;
  readonly readOnly = true as const;
  private readonly client: ShopifyAdminGraphqlClient;
  private readonly expectedOrderGid: string | undefined;
  private readonly expectedOrderName: string | undefined;

  constructor(options: ShopifyDevelopmentSourceOptions) {
    if (typeof window !== 'undefined') {
      throw new CommerceSourceError('SHOPIFY_SERVER_ONLY', 'The Shopify connector is available only on the server.');
    }
    const storeDomain = normalizeDomain(options.storeDomain);
    const clientId = safeString(options.clientId, 'Shopify development credentials are missing.', 512);
    const clientSecret = safeString(options.clientSecret, 'Shopify development credentials are missing.', 512);
    if (/[\s\u0000-\u001f\u007f]/.test(clientId) || /[\s\u0000-\u001f\u007f]/.test(clientSecret)) {
      throw new CommerceSourceError('SHOPIFY_CONFIGURATION_INVALID', 'Shopify development credentials are invalid.');
    }
    if (options.expectedOrderGid !== undefined) this.expectedOrderGid = gid(options.expectedOrderGid, 'Order');
    if (options.expectedOrderName !== undefined) {
      const expectedOrderName = safeString(options.expectedOrderName, 'The Shopify fixture order name is invalid.', 128);
      if (orderAlias(expectedOrderName) !== SHOPIFY_FIXTURE_ORDER_ID) {
        throw new CommerceSourceError('SHOPIFY_CONFIGURATION_INVALID', 'Only the AAM-2048 fixture order is allowed.');
      }
      this.expectedOrderName = expectedOrderName;
    }
    const fetchImpl = options.fetchImpl ?? globalThis.fetch;
    if (typeof fetchImpl !== 'function') {
      throw new CommerceSourceError('SHOPIFY_CONFIGURATION_INVALID', 'A server fetch implementation is required for Shopify.');
    }
    this.client = new ShopifyAdminGraphqlClient(storeDomain, clientId, clientSecret, fetchImpl);
  }

  private async readFixtureOrder(context?: CommerceSourceContext) {
    const now = currentDate(context);
    const gate = await this.client.query<{
      shop?: { plan?: { partnerDevelopment?: unknown } | null } | null;
    }>(SHOP_GATE_QUERY, {}, context?.signal);
    if (gate.shop?.plan?.partnerDevelopment !== true) {
      throw new CommerceSourceError('SHOPIFY_STORE_NOT_ALLOWED', 'Only a verified Shopify development store is allowed.');
    }
    if (this.expectedOrderGid) {
      const data = await this.client.query<{ order: ShopifyOrder | null }>(ORDER_BY_ID_QUERY, { id: this.expectedOrderGid }, context?.signal);
      if (!data.order) throw new CommerceSourceError('ORDER_NOT_FOUND', 'The verified Shopify development fixture was not found.');
      const mapped = mapShopifyOrder(data.order, now);
      if (mapped.provider.providerOrderId !== this.expectedOrderGid) {
        throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'Shopify returned a different order than the verified fixture.');
      }
      return mapped;
    }
    const data = await this.client.query<{ orders: { nodes?: unknown } }>(ORDER_SEARCH_QUERY, { query: SHOPIFY_ORDER_SEARCH }, context?.signal);
    const candidates = arrayField(data.orders?.nodes, 'Shopify returned no candidate fixture orders.') as ShopifyOrder[];
    const verified: CommerceOrderRead[] = [];
    for (const candidate of candidates) {
      try {
        verified.push(mapShopifyOrder(candidate, now));
      } catch {
        // Candidate order text is untrusted; silently discard non-fixtures.
      }
    }
    const named = verified.filter((candidate) => this.expectedOrderName
      ? orderAlias(candidate.provider.providerOrderName) === orderAlias(this.expectedOrderName)
      : orderAlias(candidate.provider.providerOrderName) === SHOPIFY_FIXTURE_ORDER_ID);
    if (named.length === 1) return named[0];
    if (named.length > 1 || verified.length !== 1) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_AMBIGUOUS', 'The verified Shopify fixture order could not be selected safely.');
    }
    return verified[0];
  }

  async getOrder(orderId: string, context?: CommerceSourceContext): Promise<CommerceOrderRead> {
    if (orderId !== SHOPIFY_FIXTURE_ORDER_ID) {
      throw new CommerceSourceError('ORDER_NOT_FOUND', 'The verified Shopify development fixture was not found.');
    }
    if (context?.signal?.aborted) {
      throw new CommerceSourceError('SHOPIFY_AUTH_UNAVAILABLE', 'Shopify authentication could not be reached.', { retryable: true });
    }
    try {
      return await withShopifyOperationDeadline(context?.signal, (operationSignal) => this.readFixtureOrder({
        now: context?.now,
        signal: operationSignal,
      }));
    } catch (error) {
      if (error instanceof ShopifyRequestInterruptedError) {
        const code = this.client.hasAccessToken() ? 'SHOPIFY_UPSTREAM_UNAVAILABLE' : 'SHOPIFY_AUTH_UNAVAILABLE';
        throw new CommerceSourceError(code, code === 'SHOPIFY_AUTH_UNAVAILABLE'
          ? 'Shopify authentication could not be reached.'
          : 'Shopify could not be reached.', { retryable: true });
      }
      throw error;
    }
  }

  private async readReturnable(order: CommerceOrderRead, context?: CommerceSourceContext): Promise<ReturnableSnapshot> {
    const data = await this.client.query<{ returnableFulfillments: { nodes?: unknown } }>(
      RETURNABLE_FULFILLMENTS_QUERY,
      { orderId: order.provider.providerOrderId },
      context?.signal,
    );
    const byLineItemId = new Map<string, ReturnableLine[]>();
    const references = Object.fromEntries(Object.entries(order.itemReferences).map(([itemId, ref]) => [itemId, {
      ...ref,
      fulfillmentLineItemIds: [...ref.fulfillmentLineItemIds],
    }])) as Record<string, CommerceItemReference>;
    for (const fulfillment of arrayField(data.returnableFulfillments?.nodes, 'Shopify returned no returnability data.') as ReturnableFulfillment[]) {
      const lines = arrayField(fulfillment.returnableFulfillmentLineItems?.nodes, 'Shopify returned malformed returnability data.') as ReturnableFulfillmentLine[];
      for (const line of lines) {
        const lineItemId = gid(line.fulfillmentLineItem?.lineItem?.id, 'LineItem');
        const fulfillmentLineItemId = gid(line.fulfillmentLineItem?.id, 'FulfillmentLineItem');
        const quantity = integer(line.quantity, 'Shopify returned an invalid returnable quantity.', 1);
        const knownItem = Object.entries(references).find(([, ref]) => ref.providerItemId === lineItemId);
        if (!knownItem) continue;
        const [itemId, reference] = knownItem;
        const existing = byLineItemId.get(lineItemId) ?? [];
        if (existing.some((candidate) => candidate.fulfillmentLineItemId === fulfillmentLineItemId)) {
          throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned duplicate returnability data.');
        }
        existing.push({ fulfillmentLineItemId, quantity });
        byLineItemId.set(lineItemId, existing);
        if (!reference.fulfillmentLineItemIds.includes(fulfillmentLineItemId)) reference.fulfillmentLineItemIds.push(fulfillmentLineItemId);
        references[itemId] = reference;
      }
    }
    for (const [itemId, reference] of Object.entries(references)) {
      const item = order.order.items.find((candidate) => candidate.itemId === itemId);
      const available = byLineItemId.get(reference.providerItemId)?.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
      if (!item || available > item.quantity) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned more returnable quantity than the verified order.');
      }
    }
    return { byLineItemId, itemReferences: references };
  }

  private async replacementVariant(
    order: CommerceOrderRead,
    itemId: string,
    context?: CommerceSourceContext,
  ): Promise<(ShopifyVariant & { productId: string }) | null> {
    if (itemId !== ITEM_IDS.shoes) return null;
    const productId = order.itemReferences[itemId]?.providerProductId;
    if (!productId) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify shoe product reference is missing.');
    const data = await this.client.query<{ product: ShopifyProduct | null }>(PRODUCT_VARIANTS_QUERY, { productId }, context?.signal);
    if (!data.product || !hasRequiredTags(data.product.tags)) {
      throw new CommerceSourceError('SHOPIFY_FIXTURE_REJECTED', 'The Shopify replacement product is not a verified fictional product.');
    }
    const variants = arrayField(data.product.variants?.nodes, 'Shopify returned no replacement variants.') as ShopifyVariant[];
    const target = variants.find((variant) => variant.sku === SHOPIFY_FIXTURE_SKUS.shoesSize9);
    if (!target) return null;
    return { ...target, productId: gid(data.product.id, 'Product') };
  }

  async getReturnExchangeOptions(
    order: CommerceOrderRead,
    itemIds: readonly string[],
    context?: CommerceSourceContext,
  ): Promise<CommerceOptionsRead> {
    try {
      return await withShopifyOperationDeadline(context?.signal, (operationSignal) => this.getReturnExchangeOptionsWithinOperation(
        order,
        itemIds,
        { now: context?.now, signal: operationSignal },
      ));
    } catch (error) {
      if (error instanceof ShopifyRequestInterruptedError) {
        throw new CommerceSourceError('SHOPIFY_UPSTREAM_UNAVAILABLE', 'Shopify could not be reached.', { retryable: true });
      }
      throw error;
    }
  }

  private async getReturnExchangeOptionsWithinOperation(
    order: CommerceOrderRead,
    itemIds: readonly string[],
    context?: CommerceSourceContext,
  ): Promise<CommerceOptionsRead> {
    assertShopifyOrder(order);
    assertItemIds(order.order, itemIds);
    const now = currentDate(context);
    const returnable = await this.readReturnable(order, context);
    const enrichedOrder: CommerceOrderRead = { ...order, itemReferences: returnable.itemReferences };
    const eligibilityByItem: CommerceItemEligibility[] = order.order.items.map((item) => {
      const reference = enrichedOrder.itemReferences[item.itemId];
      const available = reference ? (returnable.byLineItemId.get(reference.providerItemId) ?? []).reduce((sum, line) => sum + line.quantity, 0) : 0;
      const returnableQuantity = Math.min(item.quantity, available);
      return {
        itemId: item.itemId,
        providerEligible: item.fulfillmentStatus === 'delivered' && returnableQuantity >= item.quantity,
        returnableQuantity,
        reason: item.fulfillmentStatus !== 'delivered'
          ? 'The Shopify order is not fully delivered.'
          : returnableQuantity < item.quantity
            ? 'Shopify did not mark this item as returnable right now.'
            : null,
      };
    });
    const selectedEligibility = eligibilityByItem.filter((item) => itemIds.includes(item.itemId));
    const returnItems: ReturnCalculationItem[] = selectedEligibility
      .filter((item) => item.providerEligible)
      .map((item) => ({ itemId: item.itemId, quantity: item.returnableQuantity }));
    const calculation = returnItems.length > 0
      ? await this.calculateReturn({ order: enrichedOrder, returnItems }, context)
      : null;
    const refundByItem = new Map((calculation?.returnItems ?? []).map((item) => [item.itemId, item.refundAmount]));
    const optionsByItem: ItemOptions[] = [];
    for (const eligibility of selectedEligibility) {
      const item = order.order.items.find((candidate) => candidate.itemId === eligibility.itemId)!;
      let exchangeVariants: ExchangeVariant[] = [];
      if (eligibility.itemId === ITEM_IDS.shoes && eligibility.providerEligible) {
        const target = await this.replacementVariant(enrichedOrder, eligibility.itemId, context);
        if (target) {
          const sourceMinor = moneyMinor(item.unitPrice);
          const targetMinor = moneyMinor(target.price);
          exchangeVariants = [{
            variantId: gid(target.id, 'ProductVariant'),
            label: 'Stone · Size 9',
            available: target.availableForSale === true && typeof target.inventoryQuantity === 'number'
              && Number.isInteger(target.inventoryQuantity) && target.inventoryQuantity > 0,
            additionalCost: moneyText(Math.max(0, targetMinor - sourceMinor)),
          }];
        }
      }
      optionsByItem.push({
        itemId: item.itemId,
        eligible: eligibility.providerEligible,
        blockedReason: eligibility.reason,
        refundAmount: refundByItem.get(item.itemId) ?? '0.00',
        refundDestinationMasked: order.order.maskedRefundDestination,
        exchangeVariants,
        additionalAmountDue: exchangeVariants[0]?.additionalCost ?? '0.00',
        fees: [],
        deadline: SHOPIFY_UNKNOWN_RETURN_DEADLINE,
      });
    }
    const options: ReturnExchangeOptions = {
      orderId: order.order.orderId,
      orderVersion: order.order.orderVersion,
      optionsByItem,
      dropOffOptions: [...SHOPIFY_DEMO_DROP_OFF_OPTIONS],
      policyVersion: SHOPIFY_POLICY_VERSION,
      generatedAt: now.toISOString(),
      source: SHOPIFY_SOURCE,
      readOnly: true,
    };
    return {
      options,
      provider: { ...order.provider },
      eligibilityByItem: selectedEligibility,
      calculationId: calculation?.providerCalculationId ?? null,
    };
  }

  async calculateReturn(
    input: ReturnCalculationRequest,
    context?: CommerceSourceContext,
  ): Promise<CommerceReturnCalculation | null> {
    assertShopifyOrder(input.order);
    if (input.returnItems.length < 1) return null;
    const returnable = await this.readReturnable(input.order, context);
    const order: CommerceOrderRead = { ...input.order, itemReferences: returnable.itemReferences };
    const known = new Set(order.order.items.map((item) => item.itemId));
    const returnIds = new Set<string>();
    const returnLineItems: Array<{ fulfillmentLineItemId: string; quantity: number }> = [];
    const reverseFli = new Map<string, string>();
    const returnRequests: ReturnCalculationItem[] = [];
    for (const request of input.returnItems) {
      if (returnIds.has(request.itemId) || !known.has(request.itemId)) {
        throw new CommerceSourceError('INVALID_INPUT', 'Return items must be unique items from the authenticated order.');
      }
      returnIds.add(request.itemId);
      const item = order.order.items.find((candidate) => candidate.itemId === request.itemId)!;
      const quantity = integer(request.quantity, 'Return quantity must be a positive integer.', 1, item.quantity);
      const reference = order.itemReferences[request.itemId];
      if (!reference) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'The Shopify fixture item reference is missing.');
      }
      const lines = returnable.byLineItemId.get(reference.providerItemId) ?? [];
      let remaining = quantity;
      for (const line of lines) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, line.quantity);
        returnLineItems.push({ fulfillmentLineItemId: line.fulfillmentLineItemId, quantity: take });
        reverseFli.set(line.fulfillmentLineItemId, request.itemId);
        remaining -= take;
      }
      if (remaining > 0) throw new CommerceSourceError('SHOPIFY_NOT_RETURNABLE', 'Shopify no longer marks one requested item as returnable.', { retryable: true });
      returnRequests.push({ itemId: request.itemId, quantity });
    }
    const exchangeRequests: ExchangeCalculationItem[] = [];
    const exchangeLineItems: Array<{ variantId: string; quantity: number }> = [];
    const exchangeIds = new Set<string>();
    for (const request of input.exchangeItems ?? []) {
      if (exchangeIds.has(request.itemId) || !returnIds.has(request.itemId)) {
        throw new CommerceSourceError('INVALID_INPUT', 'Each exchange must correspond to one returned item.');
      }
      exchangeIds.add(request.itemId);
      const item = order.order.items.find((candidate) => candidate.itemId === request.itemId)!;
      const quantity = integer(request.quantity, 'Exchange quantity must be a positive integer.', 1, item.quantity);
      const target = await this.replacementVariant(order, request.itemId, context);
      const targetId = gid(request.providerVariantId, 'ProductVariant');
      if (!target || gid(target.id, 'ProductVariant') !== targetId || target.availableForSale !== true
        || typeof target.inventoryQuantity !== 'number' || !Number.isInteger(target.inventoryQuantity) || target.inventoryQuantity < quantity) {
        throw new CommerceSourceError('SHOPIFY_EXCHANGE_UNAVAILABLE', 'The requested Shopify replacement is not currently available.', { retryable: true });
      }
      exchangeRequests.push({ itemId: request.itemId, quantity, providerVariantId: targetId });
      exchangeLineItems.push({ variantId: targetId, quantity });
    }
    const shipping = input.returnShippingFee ?? '0.00';
    const shippingMinor = moneyMinor(shipping);
    const variablesInput: JsonRecord = {
      orderId: order.provider.providerOrderId,
      returnLineItems,
      exchangeLineItems,
    };
    if (shippingMinor > 0) variablesInput.returnShippingFee = { amount: { amount: shipping, currencyCode: 'USD' } };
    const data = await this.client.query<{ returnCalculate: {
      id?: unknown;
      returnLineItems?: unknown;
      exchangeLineItems?: unknown;
      returnShippingFee?: { amountSet?: ShopifyMoneyBag } | null;
    } | null }>(RETURN_CALCULATE_QUERY, { input: variablesInput }, context?.signal);
    if (!data.returnCalculate) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned no return calculation.');
    const providerCalculationId = gid(data.returnCalculate.id, 'CalculatedReturn');
    const calculatedReturns = arrayField(data.returnCalculate.returnLineItems, 'Shopify returned no calculated return lines.') as CalculatedReturnLine[];
    const expectedReturnQuantities = new Map(returnLineItems.map((line) => [line.fulfillmentLineItemId, line.quantity]));
    if (calculatedReturns.length !== expectedReturnQuantities.size) {
      throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an incomplete return calculation.');
    }
    const refundMinorByItem = new Map<string, number>();
    const seenReturnLines = new Set<string>();
    for (const line of calculatedReturns) {
      const fli = gid(line.fulfillmentLineItem?.id, 'FulfillmentLineItem');
      const itemId = reverseFli.get(fli);
      if (!itemId) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an unknown fulfillment line.');
      const expectedQuantity = expectedReturnQuantities.get(fli);
      if (expectedQuantity === undefined || seenReturnLines.has(fli)
        || integer(line.quantity, 'Shopify returned an invalid calculated return quantity.', 1, expectedQuantity) !== expectedQuantity) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned a mismatched return calculation.');
      }
      const signedAmount = signedMoneyBagMinor(line.subtotalSet) + signedMoneyBagMinor(line.totalTaxSet);
      if (signedAmount >= 0) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned a non-refund return total.');
      }
      seenReturnLines.add(fli);
      refundMinorByItem.set(itemId, (refundMinorByItem.get(itemId) ?? 0) - signedAmount);
    }
    const returnItems = returnRequests.map((request) => ({
      itemId: request.itemId,
      quantity: request.quantity,
      refundAmount: moneyText(refundMinorByItem.get(request.itemId) ?? 0),
    }));
    const calculatedExchanges = arrayField(data.returnCalculate.exchangeLineItems, 'Shopify returned no calculated exchange lines.') as CalculatedExchangeLine[];
    if (calculatedExchanges.length !== exchangeRequests.length) {
      throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned an incomplete exchange calculation.');
    }
    let exchangeTotalMinor = 0;
    const exchangeItems = exchangeRequests.map((request, index) => {
      const line = calculatedExchanges[index];
      const targetId = gid(line.variant?.id, 'ProductVariant');
      if (targetId !== request.providerVariantId) throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned a mismatched exchange calculation.');
      if (integer(line.quantity, 'Shopify returned an invalid calculated exchange quantity.', 1, request.quantity) !== request.quantity) {
        throw new CommerceSourceError('SHOPIFY_DATA_UNAVAILABLE', 'Shopify returned a mismatched exchange quantity.');
      }
      const targetTotal = moneyBagMinor(line.subtotalSet) + moneyBagMinor(line.totalTaxSet);
      exchangeTotalMinor += targetTotal;
      const source = order.order.items.find((item) => item.itemId === request.itemId)!;
      const sourceTotal = moneyMinor(source.unitPrice) * request.quantity;
      return {
        itemId: request.itemId,
        quantity: request.quantity,
        providerVariantId: targetId,
        additionalCost: moneyText(Math.max(0, targetTotal - sourceTotal)),
      };
    });
    const shippingResult = data.returnCalculate.returnShippingFee?.amountSet
      ? moneyBagMinor(data.returnCalculate.returnShippingFee.amountSet)
      : shippingMinor;
    const grossRefundMinor = returnItems.reduce((sum, item) => sum + moneyMinor(item.refundAmount), 0);
    const netMinor = grossRefundMinor - exchangeTotalMinor - shippingResult;
    return {
      providerCalculationId,
      providerRevision: order.provider.providerRevision,
      refundAmount: moneyText(Math.max(0, netMinor)),
      additionalCost: moneyText(Math.max(0, -netMinor)),
      returnShippingFee: moneyText(shippingResult),
      returnItems,
      exchangeItems,
    };
  }
}
