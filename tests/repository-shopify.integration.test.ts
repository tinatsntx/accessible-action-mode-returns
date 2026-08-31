import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Principal, ResolutionIntent } from '../lib/contracts';
import {
  SHOPIFY_ADMIN_API_VERSION,
  SHOPIFY_DEMO_DROP_OFF_OPTIONS,
  SHOPIFY_FIXTURE_SKUS,
  SHOPIFY_SOURCE,
  VERIFIED_SHOPIFY_DEVELOPMENT_STORE,
} from '../lib/commerce/shopify-development';
import { ITEM_IDS, SYNTHETIC_ORDER_ID } from '../lib/policy';

type JsonRecord = Record<string, unknown>;

const testState = vi.hoisted(() => ({ db: undefined as D1Database | undefined }));

vi.mock('@/db', () => ({
  getD1: () => {
    if (!testState.db) throw new Error('Test D1 is not ready.');
    return testState.db;
  },
}));

const repository = await import('../lib/repository');

const ORDER_GID = 'gid://shopify/Order/6127714500659';
const JACKET_LINE_GID = 'gid://shopify/LineItem/1001';
const SHOES_LINE_GID = 'gid://shopify/LineItem/1002';
const COFFEE_LINE_GID = 'gid://shopify/LineItem/1003';
const JACKET_FULFILLMENT_LINE_GID = 'gid://shopify/FulfillmentLineItem/2001';
const SHOES_FULFILLMENT_LINE_GID = 'gid://shopify/FulfillmentLineItem/2002';
const COFFEE_FULFILLMENT_LINE_GID = 'gid://shopify/FulfillmentLineItem/2003';
const SHOES_SIZE_85_VARIANT_GID = 'gid://shopify/ProductVariant/3002';
const SHOES_SIZE_9_VARIANT_GID = 'gid://shopify/ProductVariant/3009';
const JACKET_PRODUCT_GID = 'gid://shopify/Product/4001';
const SHOES_PRODUCT_GID = 'gid://shopify/Product/4002';
const COFFEE_PRODUCT_GID = 'gid://shopify/Product/4003';
const CLIENT_ID = 'repository-test-client-id';
const CLIENT_SECRET = 'repository-test-client-secret';
const ACCESS_TOKEN = 'repository-test-ephemeral-token';
const BASE_TIME = new Date('2026-08-30T12:00:00.000Z');
const ENV_KEYS = [
  'AAM_COMMERCE_SOURCE',
  'SHOPIFY_SHOP',
  'SHOPIFY_CLIENT_ID',
  'SHOPIFY_CLIENT_SECRET',
  'SHOPIFY_ORDER_ID',
] as const;
type EnvironmentKey = (typeof ENV_KEYS)[number];

const GRAPHQL_URL = `https://${VERIFIED_SHOPIFY_DEVELOPMENT_STORE}/admin/api/${SHOPIFY_ADMIN_API_VERSION}/graphql.json`;
const AUTH_URL = `https://${VERIFIED_SHOPIFY_DEVELOPMENT_STORE}/admin/oauth/access_token`;
const FIXTURE_TAGS = ['aam-test-fixture', 'accessible-action-mode'];

const heroIntents: ResolutionIntent[] = [
  { itemId: ITEM_IDS.jacket, preferredOutcome: 'refund' },
  {
    itemId: ITEM_IDS.shoes,
    preferredOutcome: 'exchange',
    exchangeVariantId: SHOES_SIZE_9_VARIANT_GID,
    fallbackOutcome: 'refund',
    maximumAdditionalCost: '0.00',
  },
  { itemId: ITEM_IDS.coffee, preferredOutcome: 'keep' },
];

function principal(id: string): Principal {
  return { id, email: `${id}@example.test`, displayName: id, localDevelopment: true };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fixtureLine({
  id,
  sku,
  variantId,
  productId,
  price,
  title,
}: {
  id: string;
  sku: string;
  variantId: string;
  productId: string;
  price: string;
  title: string;
}): JsonRecord {
  return {
    id,
    sku,
    quantity: 1,
    currentQuantity: 1,
    refundableQuantity: 1,
    unfulfilledQuantity: 0,
    originalUnitPriceSet: { shopMoney: { amount: price, currencyCode: 'USD' } },
    variant: {
      id: variantId,
      title,
      sku,
      product: { id: productId, tags: [...FIXTURE_TAGS] },
    },
  };
}

function fixtureOrder(): JsonRecord {
  return {
    id: ORDER_GID,
    name: '#AAM-2048',
    test: true,
    tags: [...FIXTURE_TAGS],
    currencyCode: 'USD',
    displayFinancialStatus: 'PAID',
    displayFulfillmentStatus: 'FULFILLED',
    createdAt: '2026-08-29T11:00:00.000Z',
    updatedAt: '2026-08-30T11:00:00.000Z',
    lineItems: {
      nodes: [
        fixtureLine({
          id: JACKET_LINE_GID,
          sku: SHOPIFY_FIXTURE_SKUS.jacket,
          variantId: 'gid://shopify/ProductVariant/3001',
          productId: JACKET_PRODUCT_GID,
          price: '74.00',
          title: 'Midnight blue · Medium',
        }),
        fixtureLine({
          id: SHOES_LINE_GID,
          sku: SHOPIFY_FIXTURE_SKUS.shoes,
          variantId: SHOES_SIZE_85_VARIANT_GID,
          productId: SHOES_PRODUCT_GID,
          price: '96.00',
          title: 'Stone · Size 8.5',
        }),
        fixtureLine({
          id: COFFEE_LINE_GID,
          sku: SHOPIFY_FIXTURE_SKUS.coffee,
          variantId: 'gid://shopify/ProductVariant/3003',
          productId: COFFEE_PRODUCT_GID,
          price: '119.00',
          title: 'Matte black',
        }),
      ],
    },
  };
}

function returnableFulfillmentNodes(): JsonRecord[] {
  const lines = [
    [JACKET_LINE_GID, JACKET_FULFILLMENT_LINE_GID],
    [SHOES_LINE_GID, SHOES_FULFILLMENT_LINE_GID],
    [COFFEE_LINE_GID, COFFEE_FULFILLMENT_LINE_GID],
  ];
  return lines.map(([lineItemId, fulfillmentLineItemId], index) => ({
    id: `gid://shopify/ReturnableFulfillment/${5001 + index}`,
    fulfillment: {
      id: `gid://shopify/Fulfillment/${6001 + index}`,
      status: 'SUCCESS',
      displayStatus: 'FULFILLED',
      deliveredAt: null,
    },
    returnableFulfillmentLineItems: {
      nodes: [{
        quantity: 1,
        fulfillmentLineItem: {
          id: fulfillmentLineItemId,
          lineItem: { id: lineItemId },
        },
      }],
    },
  }));
}

function shoeProduct(): JsonRecord {
  return {
    id: SHOES_PRODUCT_GID,
    tags: [...FIXTURE_TAGS],
    variants: {
      nodes: [
        {
          id: SHOES_SIZE_85_VARIANT_GID,
          title: 'Stone · Size 8.5',
          sku: SHOPIFY_FIXTURE_SKUS.shoes,
          price: '96.00',
          inventoryQuantity: 9,
          availableForSale: true,
          selectedOptions: [{ name: 'Size', value: '8.5' }],
        },
        {
          id: SHOES_SIZE_9_VARIANT_GID,
          title: 'Stone · Size 9',
          sku: SHOPIFY_FIXTURE_SKUS.shoesSize9,
          price: '96.00',
          inventoryQuantity: 10,
          availableForSale: true,
          selectedOptions: [{ name: 'Size', value: '9' }],
        },
      ],
    },
  };
}

function calculationFor(input: unknown): JsonRecord {
  const inputRecord = (input && typeof input === 'object' ? input : {}) as JsonRecord;
  const returnLineItems = Array.isArray(inputRecord.returnLineItems)
    ? inputRecord.returnLineItems as JsonRecord[]
    : [];
  const exchangeLineItems = Array.isArray(inputRecord.exchangeLineItems)
    ? inputRecord.exchangeLineItems as JsonRecord[]
    : [];
  const refundByFulfillmentLineItem: Record<string, string> = {
    [JACKET_FULFILLMENT_LINE_GID]: '-74.00',
    [SHOES_FULFILLMENT_LINE_GID]: '-96.00',
    [COFFEE_FULFILLMENT_LINE_GID]: '-119.00',
  };
  return {
    id: 'gid://shopify/CalculatedReturn/9eb805ab-9806-40c8-bcbf-905b132e3e33',
    returnLineItems: returnLineItems.map((line) => ({
      quantity: line.quantity,
      fulfillmentLineItem: { id: line.fulfillmentLineItemId },
      subtotalSet: {
        shopMoney: {
          amount: refundByFulfillmentLineItem[String(line.fulfillmentLineItemId)] ?? '0.00',
          currencyCode: 'USD',
        },
      },
      totalTaxSet: { shopMoney: { amount: '0.00', currencyCode: 'USD' } },
    })),
    exchangeLineItems: exchangeLineItems.map((line) => ({
      quantity: line.quantity,
      variant: { id: line.variantId, sku: SHOPIFY_FIXTURE_SKUS.shoesSize9 },
      subtotalSet: { shopMoney: { amount: '96.00', currencyCode: 'USD' } },
      totalTaxSet: { shopMoney: { amount: '0.00', currencyCode: 'USD' } },
    })),
    returnShippingFee: null,
  };
}

type MockFetch = {
  fetchImpl: typeof fetch;
  graphqlQueries: string[];
  graphqlBodies: JsonRecord[];
  requestMethods: string[];
};

function makeMockFetch(): MockFetch {
  const order = fixtureOrder();
  const returnableNodes = returnableFulfillmentNodes();
  const product = shoeProduct();
  const graphqlQueries: string[] = [];
  const graphqlBodies: JsonRecord[] = [];
  const requestMethods: string[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    requestMethods.push(`${init?.method ?? 'GET'} ${url}`);
    if (url === AUTH_URL) {
      return jsonResponse({ access_token: ACCESS_TOKEN, expires_in: 3600 });
    }
    if (url !== GRAPHQL_URL) return jsonResponse({ errors: [{ message: 'unexpected endpoint' }] }, 404);
    const body = JSON.parse(String(init?.body ?? '{}')) as JsonRecord;
    const query = String(body.query ?? '');
    graphqlQueries.push(query);
    graphqlBodies.push(body);
    if (query.includes('AamReturnsShopGate')) {
      return jsonResponse({ data: { shop: { plan: { partnerDevelopment: true } } } });
    }
    if (query.includes('query AamReturnsFixtureOrder(')) return jsonResponse({ data: { order } });
    if (query.includes('AamReturnsFixtureOrders')) return jsonResponse({ data: { orders: { nodes: [order] } } });
    if (query.includes('AamReturnsReturnableFulfillments')) {
      return jsonResponse({ data: { returnableFulfillments: { nodes: returnableNodes } } });
    }
    if (query.includes('AamReturnsReplacementVariants')) return jsonResponse({ data: { product } });
    if (query.includes('AamReturnsCalculate')) {
      const variables = (body.variables ?? {}) as JsonRecord;
      return jsonResponse({ data: { returnCalculate: calculationFor(variables.input) } });
    }
    return jsonResponse({ errors: [{ message: 'unexpected GraphQL operation' }] }, 400);
  });
  return { fetchImpl, graphqlQueries, graphqlBodies, requestMethods };
}

let miniflare: Miniflare;
let activeMock: MockFetch;
let originalEnvironment: Partial<Record<EnvironmentKey, string | undefined>>;

function setShopifyEnvironment() {
  process.env.AAM_COMMERCE_SOURCE = 'shopify_development';
  process.env.SHOPIFY_SHOP = VERIFIED_SHOPIFY_DEVELOPMENT_STORE;
  process.env.SHOPIFY_CLIENT_ID = CLIENT_ID;
  process.env.SHOPIFY_CLIENT_SECRET = CLIENT_SECRET;
  process.env.SHOPIFY_ORDER_ID = ORDER_GID;
}

function setSyntheticEnvironment() {
  process.env.AAM_COMMERCE_SOURCE = 'synthetic';
  delete process.env.SHOPIFY_SHOP;
  delete process.env.SHOPIFY_CLIENT_ID;
  delete process.env.SHOPIFY_CLIENT_SECRET;
  delete process.env.SHOPIFY_ORDER_ID;
}

function restoreEnvironment() {
  for (const key of ENV_KEYS) {
    const value = originalEnvironment[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

async function stageHero(actor: Principal) {
  return repository.stageResolutionPlan(actor, {
    orderId: SYNTHETIC_ORDER_ID,
    expectedOrderVersion: 1,
    intents: heroIntents,
    preferredReturnMethod: 'any_free_method',
  }, { now: BASE_TIME });
}

describe('Shopify development source repository integration', () => {
  beforeAll(async () => {
    originalEnvironment = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
    miniflare = new Miniflare(
      convertV4MiniflareOptions({
        modules: true,
        script: 'export default { fetch() { return new Response("ok"); } }',
        compatibilityDate: '2026-08-28',
        d1Databases: { DB: 'shopify-repository-integration-db' },
      }),
    );
    testState.db = await miniflare.getD1Database('DB');
  });

  beforeEach(() => {
    setShopifyEnvironment();
    activeMock = makeMockFetch();
    vi.stubGlobal('fetch', activeMock.fetchImpl);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setShopifyEnvironment();
  });

  afterAll(async () => {
    restoreEnvironment();
    await miniflare.dispose();
  });

  it('hydrates the verified development-store workspace, order, and options with source badges', async () => {
    const workspace = await repository.getWorkspace(principal('shopify-workspace-badge'), { now: BASE_TIME });

    expect(workspace.store).toEqual({
      id: 'aam-returns-test',
      name: 'AAM Returns Test',
      dataMode: 'shopify_development',
    });
    expect(workspace.source).toEqual(SHOPIFY_SOURCE);
    expect(workspace.order).toMatchObject({
      orderId: 'AAM-2048',
      orderVersion: 'order-v1',
      currency: 'USD',
      maskedRefundDestination: 'Original payment method (Shopify-managed)',
      status: 'delivered',
      source: SHOPIFY_SOURCE,
      readOnly: true,
    });
    expect(workspace.order.items.map((item) => ({
      itemId: item.itemId,
      title: item.title,
      variantTitle: item.variantTitle,
      unitPrice: item.unitPrice,
      fulfillmentStatus: item.fulfillmentStatus,
      returnDeadline: item.returnDeadline,
    }))).toEqual([
      {
        itemId: ITEM_IDS.jacket,
        title: 'Blue field jacket',
        variantTitle: 'Midnight blue · Medium',
        unitPrice: '74.00',
        fulfillmentStatus: 'delivered',
        returnDeadline: '',
      },
      {
        itemId: ITEM_IDS.shoes,
        title: 'Everyday running shoes',
        variantTitle: 'Stone · Size 8.5',
        unitPrice: '96.00',
        fulfillmentStatus: 'delivered',
        returnDeadline: '',
      },
      {
        itemId: ITEM_IDS.coffee,
        title: 'Countertop coffee maker',
        variantTitle: 'Matte black',
        unitPrice: '119.00',
        fulfillmentStatus: 'delivered',
        returnDeadline: '',
      },
    ]);
    expect(workspace.options).toMatchObject({
      orderId: 'AAM-2048',
      orderVersion: 'order-v1',
      source: SHOPIFY_SOURCE,
      readOnly: true,
    });
    expect(workspace.options.dropOffOptions).toEqual([...SHOPIFY_DEMO_DROP_OFF_OPTIONS]);
    expect(workspace.options.optionsByItem.map((item) => ({
      itemId: item.itemId,
      eligible: item.eligible,
      refundAmount: item.refundAmount,
      exchangeVariants: item.exchangeVariants,
    }))).toEqual([
      { itemId: ITEM_IDS.jacket, eligible: true, refundAmount: '74.00', exchangeVariants: [] },
      {
        itemId: ITEM_IDS.shoes,
        eligible: true,
        refundAmount: '96.00',
        exchangeVariants: [{
          variantId: SHOES_SIZE_9_VARIANT_GID,
          label: 'Stone · Size 9',
          available: true,
          additionalCost: '0.00',
        }],
      },
      { itemId: ITEM_IDS.coffee, eligible: true, refundAmount: '119.00', exchangeVariants: [] },
    ]);
  });

  it('stages the exact hero plan as a local simulated review and keeps it not submitted', async () => {
    const actor = principal('shopify-stage-hero');
    const staged = await stageHero(actor);

    expect(staged.plan).toMatchObject({
      planVersion: 'plan-v1',
      status: 'staged',
      approvalStatus: 'pending',
      expectedOrderVersion: 'order-v1',
      totalRefund: '74.00',
      totalAdditionalCost: '0.00',
      blockedItems: [],
      requiresPageApproval: true,
      submitted: false,
      returnMethod: {
        methodId: 'qr-dropoff-free',
        type: 'free_dropoff',
        fee: '0.00',
      },
    });
    expect(staged.plan.summary).toContain('Not submitted.');
    expect(staged.plan.itemResolutions.map((item) => [item.itemId, item.resolvedOutcome])).toEqual([
      [ITEM_IDS.jacket, 'refund'],
      [ITEM_IDS.shoes, 'exchange'],
      [ITEM_IDS.coffee, 'keep'],
    ]);
    expect(staged.workspace.source).toEqual(SHOPIFY_SOURCE);
    expect(staged.workspace.order.items.every((item) => item.returnStatus === 'none')).toBe(true);
  });

  it('requires ordinary page approval, then locally simulates one approved application without GraphQL mutation', async () => {
    const actor = principal('shopify-apply-once');
    const staged = await stageHero(actor);

    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'shopify-apply-before-approval',
    }, { now: new Date(BASE_TIME.getTime() + 2_000) })).rejects.toMatchObject({
      code: 'APPROVAL_REQUIRED',
      status: 409,
    });

    const approved = await repository.decideResolutionPlan(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      decision: 'approve',
    }, { now: new Date(BASE_TIME.getTime() + 1_000) });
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
      idempotencyKey: 'shopify-apply-once',
    }, { now: new Date(BASE_TIME.getTime() + 2_000) });
    expect(applied.result).toMatchObject({
      status: 'applied',
      refundPending: '$74.00',
      exchangeReserved: 'Stone · Size 9',
      dropOffMethod: 'Free QR drop-off (simulated demo)',
      sourceMode: 'shopify_development',
      executionMode: 'simulated_only',
      simulatedOnly: true,
    });
    expect(applied.workspace.source).toEqual(SHOPIFY_SOURCE);
    expect(applied.workspace.order.orderVersion).toBe('order-v2');
    expect(applied.workspace.order.existingReturns).toEqual([
      { itemId: ITEM_IDS.jacket, outcome: 'refund', status: 'refund_pending' },
      { itemId: ITEM_IDS.shoes, outcome: 'exchange', status: 'exchange_reserved' },
    ]);

    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'shopify-apply-once',
    }, { now: new Date(BASE_TIME.getTime() + 3_000) })).rejects.toMatchObject({
      code: 'DUPLICATE_EXECUTION',
      status: 409,
    });
    await expect(repository.applyApprovedResolution(actor, {
      planId: staged.plan.planId,
      expectedPlanVersion: 1,
      idempotencyKey: 'shopify-apply-different-key',
    }, { now: new Date(BASE_TIME.getTime() + 3_000) })).rejects.toMatchObject({
      code: 'DUPLICATE_EXECUTION',
      status: 409,
    });

    const workspaceId = `shopify_development:${actor.id}`;
    const executionCount = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM resolution_executions WHERE workspace_id = ? AND plan_id = ?')
      .bind(workspaceId, staged.plan.planId)
      .first<{ count: number }>();
    expect(Number(executionCount?.count)).toBe(1);
    expect(activeMock.graphqlQueries.length).toBeGreaterThan(0);
    expect(activeMock.graphqlQueries.every((query) => /^\s*query\b/i.test(query))).toBe(true);
    expect(activeMock.graphqlQueries.some((query) => /\bmutation\b|returnProcess|refundCreate|returnCreate|fulfillmentCreate/i.test(query))).toBe(false);
    expect(activeMock.requestMethods.filter((request) => request.includes('/graphql.json')).every((request) => request.startsWith('POST '))).toBe(true);
  });

  it('keeps Shopify and synthetic workspaces isolated even for the same authenticated principal', async () => {
    const actor = principal('source-isolation');
    const shopify = await repository.getWorkspace(actor, { now: BASE_TIME });
    const staged = await stageHero(actor);
    expect(shopify.source.mode).toBe('shopify_development');

    setSyntheticEnvironment();
    const synthetic = await repository.getWorkspace(actor, { now: BASE_TIME });
    expect(synthetic.source.mode).toBe('synthetic');
    expect(synthetic.store.dataMode).toBe('synthetic');
    expect(synthetic.plans).toHaveLength(0);
    await expect(repository.getResolutionPlan(actor, staged.plan.planId, { now: BASE_TIME })).rejects.toMatchObject({
      code: 'PLAN_NOT_FOUND',
      status: 404,
    });

    setShopifyEnvironment();
    const shopifyAgain = await repository.getWorkspace(actor, { now: BASE_TIME });
    expect(shopifyAgain.source.mode).toBe('shopify_development');
    expect(shopifyAgain.plans.map((plan) => plan.planId)).toContain(staged.plan.planId);
  });

  it('fails closed when Shopify configuration is missing and never falls back to synthetic data', async () => {
    const actor = principal('missing-shopify-config');
    delete process.env.SHOPIFY_CLIENT_SECRET;

    await expect(repository.getWorkspace(actor, { now: BASE_TIME })).rejects.toMatchObject({
      code: 'SHOPIFY_CONFIGURATION_MISSING',
      status: 503,
    });
    const workspace = await testState.db!
      .prepare('SELECT workspace_id FROM shopper_workspaces WHERE workspace_id = ?')
      .bind(`shopify_development:${actor.id}`)
      .first();
    expect(workspace).toBeNull();
  });

  it('fails closed on an upstream fetch failure without creating a synthetic order or leaking credentials', async () => {
    const actor = principal('shopify-fetch-failure');
    const failingFetch = vi.fn(async () => {
      throw new Error('simulated upstream outage');
    });
    vi.stubGlobal('fetch', failingFetch);

    await expect(repository.getWorkspace(actor, { now: BASE_TIME })).rejects.toMatchObject({
      code: 'SHOPIFY_AUTH_UNAVAILABLE',
      status: 502,
    });
    const workspaceId = `shopify_development:${actor.id}`;
    const order = await testState.db!
      .prepare('SELECT order_id FROM orders WHERE workspace_id = ?')
      .bind(workspaceId)
      .first();
    const snapshot = await testState.db!
      .prepare('SELECT workspace_id FROM commerce_source_snapshots WHERE workspace_id = ?')
      .bind(workspaceId)
      .first();
    expect(order).toBeNull();
    expect(snapshot).toBeNull();
    expect(JSON.stringify({ order, snapshot })).not.toContain(CLIENT_SECRET);
    expect(JSON.stringify({ order, snapshot })).not.toContain(ACCESS_TOKEN);
  });

  it('rejects synthetic reset and stale-order controls in Shopify mode', async () => {
    const actor = principal('shopify-demo-controls');

    await expect(repository.resetDemoWorkspace(actor, {
      idempotencyKey: 'shopify-reset-denied',
    }, { now: BASE_TIME })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 403,
    });
    await expect(repository.makeOrderStale(actor, {
      idempotencyKey: 'shopify-stale-denied',
    }, { now: BASE_TIME })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 403,
    });

    const events = await testState.db!
      .prepare('SELECT COUNT(*) AS count FROM demo_events WHERE workspace_id = ?')
      .bind(`shopify_development:${actor.id}`)
      .first<{ count: number }>();
    expect(Number(events?.count)).toBe(0);
  });

  it('keeps Shopify credentials and access tokens out of persisted snapshots, audits, and results', async () => {
    const actor = principal('shopify-secret-boundary');
    const order = await repository.getOrder(actor, SYNTHETIC_ORDER_ID, {
      auditTool: 'get_order',
      now: BASE_TIME,
    });
    const options = await repository.getOptions(actor, {
      orderId: SYNTHETIC_ORDER_ID,
      itemIds: [ITEM_IDS.jacket, ITEM_IDS.shoes, ITEM_IDS.coffee],
      expectedOrderVersion: 1,
    }, {
      auditTool: 'get_return_exchange_options',
      now: BASE_TIME,
    });
    const workspace = await repository.getWorkspace(actor, { now: BASE_TIME });
    const workspaceId = `shopify_development:${actor.id}`;
    const persisted = await Promise.all([
      testState.db!.prepare('SELECT * FROM shopper_workspaces WHERE workspace_id = ?').bind(workspaceId).all(),
      testState.db!.prepare('SELECT * FROM orders WHERE workspace_id = ?').bind(workspaceId).all(),
      testState.db!.prepare('SELECT * FROM order_items WHERE workspace_id = ?').bind(workspaceId).all(),
      testState.db!.prepare('SELECT * FROM return_policies WHERE workspace_id = ?').bind(workspaceId).all(),
      testState.db!.prepare('SELECT * FROM commerce_source_snapshots WHERE workspace_id = ?').bind(workspaceId).all(),
      testState.db!.prepare('SELECT * FROM resolution_audit_events WHERE workspace_id = ?').bind(workspaceId).all(),
    ]);
    const allResults = JSON.stringify({ order, options, workspace, persisted });
    expect(allResults).not.toContain(CLIENT_SECRET);
    expect(allResults).not.toContain(ACCESS_TOKEN);
    expect(allResults).not.toContain('client_secret');
    expect(allResults).not.toContain('access_token');
    expect(JSON.stringify(persisted)).not.toContain('gid://shopify/Payment');
  });
});
