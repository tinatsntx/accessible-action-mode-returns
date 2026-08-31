import { describe, expect, it, vi } from 'vitest';

import { createCommerceSource } from '../lib/commerce/factory';
import {
  SHOPIFY_ADMIN_API_VERSION,
  SHOPIFY_DEMO_DROP_OFF_OPTIONS,
  SHOPIFY_FIXTURE_SKUS,
  SHOPIFY_SOURCE,
  VERIFIED_SHOPIFY_DEVELOPMENT_STORE,
  ShopifyDevelopmentCommerceSource,
} from '../lib/commerce/shopify-development';
import { CommerceSourceError } from '../lib/commerce/source';
import { createSyntheticCommerceSource } from '../lib/commerce/synthetic';
import { ITEM_IDS, SYNTHETIC_SOURCE } from '../lib/policy';

type JsonRecord = Record<string, unknown>;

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
const CLIENT_ID = 'unit-test-client-id';
const CLIENT_SECRET = 'unit-test-client-secret';
const ACCESS_TOKEN = 'unit-test-ephemeral-access-token';
const NOW = new Date('2026-08-30T12:00:00.000Z');

const GRAPHQL_URL = `https://${VERIFIED_SHOPIFY_DEVELOPMENT_STORE}/admin/api/${SHOPIFY_ADMIN_API_VERSION}/graphql.json`;
const AUTH_URL = `https://${VERIFIED_SHOPIFY_DEVELOPMENT_STORE}/admin/oauth/access_token`;
const FIXTURE_TAGS = ['aam-test-fixture', 'accessible-action-mode'];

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

type CalculationAmounts = {
  returnTaxByFulfillmentLineItem?: Record<string, string>;
  exchangeTax?: string;
};

function calculationFor(input: unknown, amounts: CalculationAmounts = {}): JsonRecord {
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
    id: 'gid://shopify/CalculatedReturn/7001',
    returnLineItems: returnLineItems.map((line) => {
      const fulfillmentLineItemId = line.fulfillmentLineItemId;
      return {
        quantity: line.quantity,
        fulfillmentLineItem: { id: fulfillmentLineItemId },
        subtotalSet: {
          shopMoney: {
            amount: refundByFulfillmentLineItem[String(fulfillmentLineItemId)] ?? '0.00',
            currencyCode: 'USD',
          },
        },
        totalTaxSet: {
          shopMoney: {
            amount: amounts.returnTaxByFulfillmentLineItem?.[String(fulfillmentLineItemId)] ?? '0.00',
            currencyCode: 'USD',
          },
        },
      };
    }),
    exchangeLineItems: exchangeLineItems.map((line) => ({
      quantity: line.quantity,
      variant: { id: line.variantId, sku: SHOPIFY_FIXTURE_SKUS.shoesSize9 },
      subtotalSet: { shopMoney: { amount: '96.00', currencyCode: 'USD' } },
      totalTaxSet: { shopMoney: { amount: amounts.exchangeTax ?? '0.00', currencyCode: 'USD' } },
    })),
    returnShippingFee: null,
  };
}

type MockFetchOptions = {
  order?: JsonRecord;
  searchNodes?: JsonRecord[];
  returnableNodes?: JsonRecord[];
  product?: JsonRecord;
  authStatus?: number;
  authPayload?: unknown;
  partnerDevelopment?: boolean;
  calculationAmounts?: CalculationAmounts;
};

function makeMockFetch(options: MockFetchOptions = {}) {
  const order = options.order ?? fixtureOrder();
  const searchNodes = options.searchNodes ?? [order];
  const returnableNodes = options.returnableNodes ?? returnableFulfillmentNodes();
  const product = options.product ?? shoeProduct();
  const authStatus = options.authStatus ?? 200;
  const authPayload = options.authPayload ?? { access_token: ACCESS_TOKEN, expires_in: 3600 };
  const partnerDevelopment = options.partnerDevelopment ?? true;
  const graphqlQueries: string[] = [];
  const graphqlBodies: JsonRecord[] = [];
  const graphqlHeaders: Array<Record<string, string>> = [];
  const authBodies: string[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === AUTH_URL) {
      authBodies.push(String(init?.body ?? ''));
      return jsonResponse(authPayload, authStatus);
    }
    if (url !== GRAPHQL_URL) return jsonResponse({ errors: [{ message: 'unexpected endpoint' }] }, 404);
    const body = JSON.parse(String(init?.body ?? '{}')) as JsonRecord;
    const query = String(body.query ?? '');
    graphqlQueries.push(query);
    graphqlBodies.push(body);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    graphqlHeaders.push(headers);
    if (query.includes('AamReturnsShopGate')) {
      return jsonResponse({ data: { shop: { plan: { partnerDevelopment } } } });
    }
    if (query.includes('query AamReturnsFixtureOrder(')) return jsonResponse({ data: { order } });
    if (query.includes('AamReturnsFixtureOrders')) return jsonResponse({ data: { orders: { nodes: searchNodes } } });
    if (query.includes('AamReturnsReturnableFulfillments')) {
      return jsonResponse({ data: { returnableFulfillments: { nodes: returnableNodes } } });
    }
    if (query.includes('AamReturnsReplacementVariants')) return jsonResponse({ data: { product } });
    if (query.includes('AamReturnsCalculate')) {
      const variables = (body.variables ?? {}) as JsonRecord;
      return jsonResponse({ data: { returnCalculate: calculationFor(variables.input, options.calculationAmounts) } });
    }
    return jsonResponse({ errors: [{ message: 'unexpected GraphQL operation' }] }, 400);
  });
  return { fetchImpl, graphqlQueries, graphqlBodies, graphqlHeaders, authBodies };
}

function sourceWith(fetchImpl: typeof fetch, extra: Partial<ConstructorParameters<typeof ShopifyDevelopmentCommerceSource>[0]> = {}) {
  return new ShopifyDevelopmentCommerceSource({
    storeDomain: VERIFIED_SHOPIFY_DEVELOPMENT_STORE,
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    expectedOrderGid: ORDER_GID,
    fetchImpl,
    ...extra,
  });
}

async function expectSourceError(action: Promise<unknown> | (() => unknown), code: string) {
  let error: unknown;
  try {
    await (typeof action === 'function' ? action() : action);
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeInstanceOf(CommerceSourceError);
  expect(error).toMatchObject({ code });
  return error as CommerceSourceError;
}

describe('commerce source selection and Shopify development adapter', () => {
  it('defaults to the synthetic source with no configured environment', async () => {
    const source = createCommerceSource({});
    const read = await source.getOrder('AAM-2048', { now: NOW });

    expect(source.kind).toBe('synthetic');
    expect(source.readOnly).toBe(true);
    expect(source.simulatedOnly).toBe(true);
    expect(read.order.source).toEqual(SYNTHETIC_SOURCE);
    expect(read.order.orderId).toBe('AAM-2048');
    expect(createSyntheticCommerceSource().kind).toBe('synthetic');
  });

  it('fails closed for explicit Shopify mode without credentials instead of falling back', async () => {
    const error = await expectSourceError(() => createCommerceSource({
      AAM_COMMERCE_SOURCE: 'shopify_development',
      SHOPIFY_SHOP: VERIFIED_SHOPIFY_DEVELOPMENT_STORE,
    }), 'SHOPIFY_CONFIGURATION_MISSING');

    expect(error.message).not.toContain(CLIENT_SECRET);
    expect(error.message).not.toContain(ACCESS_TOKEN);
  });

  it('rejects a non-development store and keeps the store domain fixed', async () => {
    const error = await expectSourceError(() => new ShopifyDevelopmentCommerceSource({
      storeDomain: 'another-store.myshopify.com',
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      fetchImpl: vi.fn(),
    }), 'SHOPIFY_STORE_NOT_ALLOWED');

    expect(error.message).not.toContain(CLIENT_SECRET);
    const mock = makeMockFetch();
    const source = sourceWith(mock.fetchImpl);
    await source.getOrder('AAM-2048');
    expect(mock.authBodies).toHaveLength(1);
    expect(mock.graphqlBodies[0]).toBeDefined();
    expect(mock.graphqlHeaders[0]['x-shopify-access-token']).toBe(ACCESS_TOKEN);
    expect(mock.graphqlQueries[0]).toContain('query AamReturnsShopGate');
    expect(mock.graphqlQueries[1]).toContain('query AamReturnsFixtureOrder');
  });

  it('exchanges client credentials once and uses the injected fetch for Admin GraphQL reads', async () => {
    const mock = makeMockFetch();
    const controller = new AbortController();
    const source = sourceWith(mock.fetchImpl);
    const read = await source.getOrder('AAM-2048', { signal: controller.signal });

    const auth = new URLSearchParams(mock.authBodies[0]);
    expect(auth.get('grant_type')).toBe('client_credentials');
    expect(auth.get('client_id')).toBe(CLIENT_ID);
    expect(auth.get('client_secret')).toBe(CLIENT_SECRET);
    expect(mock.fetchImpl).toHaveBeenCalledTimes(3);
    expect(mock.graphqlHeaders[0]['x-shopify-access-token']).toBe(ACCESS_TOKEN);
    expect(JSON.stringify(read)).not.toContain(CLIENT_SECRET);
    expect(JSON.stringify(read)).not.toContain(ACCESS_TOKEN);
    expect(read.order.source).toEqual(SHOPIFY_SOURCE);
    expect(read.provider.source).toEqual(SHOPIFY_SOURCE);
    expect(read.order.readOnly).toBe(true);
    expect(source.kind).toBe('shopify_development');
    expect(source.simulatedOnly).toBe(false);
    expect(source.readOnly).toBe(true);
  });

  it('maps only the exact fictional AAM-2048 order, products, prices, and tags', async () => {
    const mock = makeMockFetch();
    const read = await sourceWith(mock.fetchImpl).getOrder('AAM-2048', { now: NOW });

    expect(read.order).toMatchObject({
      orderId: 'AAM-2048',
      currency: 'USD',
      status: 'delivered',
      maskedRefundDestination: 'Original payment method (Shopify-managed)',
      source: SHOPIFY_SOURCE,
      readOnly: true,
    });
    expect(read.order.items.map((item) => ({
      itemId: item.itemId,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      fulfillmentStatus: item.fulfillmentStatus,
      returnDeadline: item.returnDeadline,
    }))).toEqual([
      { itemId: ITEM_IDS.jacket, unitPrice: '74.00', quantity: 1, fulfillmentStatus: 'delivered', returnDeadline: '' },
      { itemId: ITEM_IDS.shoes, unitPrice: '96.00', quantity: 1, fulfillmentStatus: 'delivered', returnDeadline: '' },
      { itemId: ITEM_IDS.coffee, unitPrice: '119.00', quantity: 1, fulfillmentStatus: 'delivered', returnDeadline: '' },
    ]);
    expect(read.provider).toMatchObject({
      provider: 'shopify_development',
      providerOrderId: ORDER_GID,
      providerOrderName: '#AAM-2048',
      fixtureVerified: true,
      deadlineKnown: false,
      source: SHOPIFY_SOURCE,
    });
    expect(Object.keys(read.itemReferences)).toEqual(expect.arrayContaining([ITEM_IDS.jacket, ITEM_IDS.shoes, ITEM_IDS.coffee]));
    expect(read.itemReferences[ITEM_IDS.jacket]).toMatchObject({
      providerItemId: JACKET_LINE_GID,
      providerVariantId: 'gid://shopify/ProductVariant/3001',
      providerProductId: JACKET_PRODUCT_GID,
    });
  });

  it('maps returnable fulfillment lines, size 9 availability, and read-only returnCalculate totals', async () => {
    const mock = makeMockFetch();
    const source = sourceWith(mock.fetchImpl);
    const order = await source.getOrder('AAM-2048', { now: NOW });
    const optionsRead = await source.getReturnExchangeOptions(
      order,
      [ITEM_IDS.jacket, ITEM_IDS.shoes, ITEM_IDS.coffee],
      { now: NOW },
    );

    expect(optionsRead.eligibilityByItem).toEqual([
      { itemId: ITEM_IDS.jacket, providerEligible: true, returnableQuantity: 1, reason: null },
      { itemId: ITEM_IDS.shoes, providerEligible: true, returnableQuantity: 1, reason: null },
      { itemId: ITEM_IDS.coffee, providerEligible: true, returnableQuantity: 1, reason: null },
    ]);
    expect(optionsRead.options.source).toEqual(SHOPIFY_SOURCE);
    expect(optionsRead.options.dropOffOptions).toEqual([...SHOPIFY_DEMO_DROP_OFF_OPTIONS]);
    expect(optionsRead.options.optionsByItem.find((item) => item.itemId === ITEM_IDS.shoes)?.exchangeVariants).toEqual([{
      variantId: SHOES_SIZE_9_VARIANT_GID,
      label: 'Stone · Size 9',
      available: true,
      additionalCost: '0.00',
    }]);

    const calculation = await source.calculateReturn({
      order,
      returnItems: [
        { itemId: ITEM_IDS.jacket, quantity: 1 },
        { itemId: ITEM_IDS.shoes, quantity: 1 },
      ],
      exchangeItems: [{
        itemId: ITEM_IDS.shoes,
        quantity: 1,
        providerVariantId: SHOES_SIZE_9_VARIANT_GID,
      }],
    }, { now: NOW });

    expect(calculation).toMatchObject({
      refundAmount: '74.00',
      additionalCost: '0.00',
      returnShippingFee: '0.00',
      providerRevision: order.provider.providerRevision,
    });
    expect(calculation?.returnItems).toEqual([
      { itemId: ITEM_IDS.jacket, quantity: 1, refundAmount: '74.00' },
      { itemId: ITEM_IDS.shoes, quantity: 1, refundAmount: '96.00' },
    ]);
    expect(calculation?.exchangeItems).toEqual([{
      itemId: ITEM_IDS.shoes,
      quantity: 1,
      providerVariantId: SHOES_SIZE_9_VARIANT_GID,
      additionalCost: '0.00',
    }]);
    const calculationBody = [...mock.graphqlBodies].reverse().find((body) => String(body.query).includes('AamReturnsCalculate'));
    const calculationInput = ((calculationBody?.variables as JsonRecord)?.input ?? {}) as JsonRecord;
    expect(calculationInput.returnLineItems).toEqual([
      { fulfillmentLineItemId: JACKET_FULFILLMENT_LINE_GID, quantity: 1 },
      { fulfillmentLineItemId: SHOES_FULFILLMENT_LINE_GID, quantity: 1 },
    ]);
    expect(calculationInput.exchangeLineItems).toEqual([{ variantId: SHOES_SIZE_9_VARIANT_GID, quantity: 1 }]);
    expect(mock.graphqlQueries.find((query) => query.includes('AamReturnsCalculate'))).toContain('totalTaxSet');
  });

  it('includes Shopify return and exchange taxes in calculated totals', async () => {
    const mock = makeMockFetch({
      calculationAmounts: {
        returnTaxByFulfillmentLineItem: {
          [JACKET_FULFILLMENT_LINE_GID]: '-6.00',
          [SHOES_FULFILLMENT_LINE_GID]: '-8.00',
        },
        exchangeTax: '8.00',
      },
    });
    const source = sourceWith(mock.fetchImpl);
    const order = await source.getOrder('AAM-2048', { now: NOW });
    const calculation = await source.calculateReturn({
      order,
      returnItems: [
        { itemId: ITEM_IDS.jacket, quantity: 1 },
        { itemId: ITEM_IDS.shoes, quantity: 1 },
      ],
      exchangeItems: [{
        itemId: ITEM_IDS.shoes,
        quantity: 1,
        providerVariantId: SHOES_SIZE_9_VARIANT_GID,
      }],
    }, { now: NOW });

    expect(calculation).not.toBeNull();
    if (!calculation) throw new Error('Expected Shopify to return a calculation.');
    expect(calculation).toMatchObject({ refundAmount: '80.00', additionalCost: '0.00' });
    expect(calculation.returnItems).toEqual([
      { itemId: ITEM_IDS.jacket, quantity: 1, refundAmount: '80.00' },
      { itemId: ITEM_IDS.shoes, quantity: 1, refundAmount: '104.00' },
    ]);
    expect(calculation.exchangeItems).toEqual([{
      itemId: ITEM_IDS.shoes,
      quantity: 1,
      providerVariantId: SHOES_SIZE_9_VARIANT_GID,
      additionalCost: '8.00',
    }]);
  });

  it('keeps every Shopify operation query-only and exposes no provider mutation capability', async () => {
    const mock = makeMockFetch();
    const source = sourceWith(mock.fetchImpl);
    const order = await source.getOrder('AAM-2048');
    await source.getReturnExchangeOptions(order, [ITEM_IDS.shoes]);
    await source.calculateReturn({
      order,
      returnItems: [{ itemId: ITEM_IDS.jacket, quantity: 1 }],
    });

    expect(mock.graphqlQueries.length).toBeGreaterThan(0);
    for (const query of mock.graphqlQueries) {
      expect(query.trimStart()).toMatch(/^query\b/);
      expect(query).not.toMatch(/\bmutation\b/i);
      expect(query).not.toMatch(/returnProcess|refundCreate|returnCreate|fulfillmentCreate/i);
    }
    expect(JSON.stringify(mock.graphqlBodies)).not.toContain(CLIENT_SECRET);
    expect(JSON.stringify(mock.graphqlBodies)).not.toContain(ACCESS_TOKEN);
  });

  it('rejects malformed, wrong, non-development, and duplicate fixture responses', async () => {
    const malformed = makeMockFetch({ order: { id: ORDER_GID, name: '#AAM-2048', test: true } });
    await expectSourceError(sourceWith(malformed.fetchImpl).getOrder('AAM-2048'), 'SHOPIFY_FIXTURE_REJECTED');

    const wrongOrder = { ...fixtureOrder(), test: false };
    const wrong = makeMockFetch({ order: wrongOrder });
    await expectSourceError(sourceWith(wrong.fetchImpl).getOrder('AAM-2048'), 'SHOPIFY_FIXTURE_REJECTED');

    const unpaidOrder = { ...fixtureOrder(), displayFinancialStatus: 'PENDING' };
    const unpaid = makeMockFetch({ order: unpaidOrder });
    await expectSourceError(sourceWith(unpaid.fetchImpl).getOrder('AAM-2048'), 'SHOPIFY_FIXTURE_REJECTED');

    const duplicate = makeMockFetch({ searchNodes: [fixtureOrder(), fixtureOrder()] });
    const duplicateSource = sourceWith(duplicate.fetchImpl, { expectedOrderGid: undefined });
    await expectSourceError(duplicateSource.getOrder('AAM-2048'), 'SHOPIFY_FIXTURE_AMBIGUOUS');

    const nonDevelopment = await expectSourceError(() => new ShopifyDevelopmentCommerceSource({
      storeDomain: 'aam-returns-test.myshopify.com.evil.example',
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      fetchImpl: vi.fn(),
    }), 'SHOPIFY_CONFIGURATION_INVALID');
    expect(nonDevelopment.message).not.toContain(CLIENT_SECRET);

    const wrongName = await expectSourceError(() => new ShopifyDevelopmentCommerceSource({
      storeDomain: VERIFIED_SHOPIFY_DEVELOPMENT_STORE,
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      expectedOrderName: '#AAM-2049',
      fetchImpl: vi.fn(),
    }), 'SHOPIFY_CONFIGURATION_INVALID');
    expect(wrongName.message).not.toContain(CLIENT_SECRET);
  });

  it('rechecks the partner-development shop gate at runtime and fails closed', async () => {
    const mock = makeMockFetch({ partnerDevelopment: false });
    await expectSourceError(sourceWith(mock.fetchImpl).getOrder('AAM-2048'), 'SHOPIFY_STORE_NOT_ALLOWED');

    expect(mock.graphqlQueries).toHaveLength(1);
    expect(mock.graphqlQueries[0]).toContain('AamReturnsShopGate');
    expect(mock.graphqlQueries[0]).not.toMatch(/\bmutation\b/i);
  });

  it('does not leak credential material when client-credentials authentication fails', async () => {
    const mock = makeMockFetch({
      authStatus: 401,
      authPayload: { error: 'invalid_client', client_secret: CLIENT_SECRET, access_token: ACCESS_TOKEN },
    });
    const error = await expectSourceError(sourceWith(mock.fetchImpl).getOrder('AAM-2048'), 'SHOPIFY_AUTH_FAILED');

    expect(error.message).not.toContain(CLIENT_SECRET);
    expect(error.message).not.toContain(ACCESS_TOKEN);
    expect(JSON.stringify(error)).not.toContain(CLIENT_SECRET);
    expect(JSON.stringify(error)).not.toContain(ACCESS_TOKEN);
  });
});
