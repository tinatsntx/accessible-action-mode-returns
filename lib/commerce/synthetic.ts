import type {
  CommerceItemEligibility,
  CommerceOrderRead,
  CommerceOptionsRead,
  CommerceReturnCalculation,
  CommerceSource,
  CommerceSourceContext,
  ExchangeCalculationItem,
  ReturnCalculationRequest,
} from './source';
import { CommerceSourceError } from './source';
import type { Order, ReturnExchangeOptions } from '../contracts';
import {
  formatMoney,
  getReturnExchangeOptions,
  ITEM_IDS,
  moneyString,
  parseMoney,
  POLICY_VERSION,
  SYNTHETIC_SOURCE,
  SYNTHETIC_ORDER_ID,
} from '../policy';

const SYNTHETIC_RETURN_DEADLINE = '2026-09-30T23:59:59.000Z';
const SYNTHETIC_MASKED_REFUND_DESTINATION = 'Original payment method (synthetic, masked)';

const FIXTURE_ITEMS = [
  {
    itemId: ITEM_IDS.jacket,
    title: 'Blue field jacket',
    variantTitle: 'Midnight blue · Medium',
    unitPrice: '74.00',
    providerVariantId: 'synthetic:variant:jacket-midnight-medium',
    providerProductId: 'synthetic:product:midnight-field-jacket',
  },
  {
    itemId: ITEM_IDS.shoes,
    title: 'Everyday running shoes',
    variantTitle: 'Stone · Size 8.5',
    unitPrice: '96.00',
    providerVariantId: 'synthetic:variant:shoes-stone-085',
    providerProductId: 'synthetic:product:stone-running-shoes',
  },
  {
    itemId: ITEM_IDS.coffee,
    title: 'Countertop coffee maker',
    variantTitle: 'Matte black',
    unitPrice: '119.00',
    providerVariantId: 'synthetic:variant:coffee-black',
    providerProductId: 'synthetic:product:matte-countertop-coffee-maker',
  },
] as const;

function currentDate(context?: CommerceSourceContext) {
  if (context?.now instanceof Date && Number.isFinite(context.now.getTime())) return context.now;
  return new Date();
}

function syntheticProvider() {
  return {
    provider: 'synthetic' as const,
    source: SYNTHETIC_SOURCE,
    providerOrderId: `synthetic:order:${SYNTHETIC_ORDER_ID}`,
    providerOrderName: SYNTHETIC_ORDER_ID,
    providerRevision: 'order-v1',
    fixtureVerified: true,
    deadlineKnown: true,
  };
}

function syntheticReferences() {
  return Object.fromEntries(FIXTURE_ITEMS.map((item) => [item.itemId, {
    providerItemId: `synthetic:line-item:${item.itemId}`,
    providerVariantId: item.providerVariantId,
    providerProductId: item.providerProductId,
    fulfillmentLineItemIds: [`synthetic:fulfillment-line-item:${item.itemId}`],
  }])) as CommerceOrderRead['itemReferences'];
}

function canonicalOrder(now: Date): Order {
  return {
    orderId: SYNTHETIC_ORDER_ID,
    orderVersion: 'order-v1',
    currency: 'USD',
    maskedRefundDestination: SYNTHETIC_MASKED_REFUND_DESTINATION,
    status: 'delivered',
    items: FIXTURE_ITEMS.map((item) => ({
      itemId: item.itemId,
      title: item.title,
      variantTitle: item.variantTitle,
      unitPrice: item.unitPrice,
      quantity: 1,
      fulfillmentStatus: 'delivered' as const,
      returnDeadline: SYNTHETIC_RETURN_DEADLINE,
      returnStatus: 'none' as const,
      itemVersion: 'item-v1',
    })),
    existingReturns: [],
    generatedAt: now.toISOString(),
    source: SYNTHETIC_SOURCE,
    readOnly: true,
  };
}

function itemEligibility(options: ReturnExchangeOptions): CommerceItemEligibility[] {
  return options.optionsByItem.map((option) => ({
    itemId: option.itemId,
    providerEligible: option.eligible,
    returnableQuantity: option.eligible ? 1 : 0,
    reason: option.blockedReason,
  }));
}

function assertValidItemIds(order: Order, itemIds: readonly string[]) {
  if (itemIds.length < 1 || itemIds.length > 20 || new Set(itemIds).size !== itemIds.length) {
    throw new CommerceSourceError('INVALID_INPUT', 'At least one unique item ID is required.');
  }
  const known = new Set(order.items.map((item) => item.itemId));
  if (itemIds.some((itemId) => !known.has(itemId))) {
    throw new CommerceSourceError('INVALID_INPUT', 'An item ID is outside the authenticated order.');
  }
}

function assertSyntheticOrder(order: CommerceOrderRead) {
  if (order.provider.provider !== 'synthetic' || order.order.orderId !== SYNTHETIC_ORDER_ID) {
    throw new CommerceSourceError('ORDER_NOT_FOUND', 'The synthetic fixture order was not found.');
  }
}

function exchangeUnitPrice(itemId: string, providerVariantId: string) {
  if (itemId === ITEM_IDS.shoes && providerVariantId === 'synthetic:variant:shoes-stone-090') return 9600;
  throw new CommerceSourceError('INVALID_INPUT', 'The requested synthetic exchange variant is not available.');
}

export class SyntheticCommerceSource implements CommerceSource {
  readonly kind = 'synthetic' as const;
  readonly simulatedOnly = true;
  readonly readOnly = true as const;

  async getOrder(orderId: string, context?: CommerceSourceContext): Promise<CommerceOrderRead> {
    if (orderId !== SYNTHETIC_ORDER_ID) {
      throw new CommerceSourceError('ORDER_NOT_FOUND', 'The synthetic fixture order was not found.');
    }
    const now = currentDate(context);
    return {
      order: canonicalOrder(now),
      provider: syntheticProvider(),
      itemReferences: syntheticReferences(),
    };
  }

  async getReturnExchangeOptions(
    order: CommerceOrderRead,
    itemIds: readonly string[],
    context?: CommerceSourceContext,
  ): Promise<CommerceOptionsRead> {
    assertSyntheticOrder(order);
    assertValidItemIds(order.order, itemIds);
    const now = currentDate(context);
    const allOptions = getReturnExchangeOptions(order.order, now);
    const options = {
      ...allOptions,
      optionsByItem: allOptions.optionsByItem.filter((item) => itemIds.includes(item.itemId)),
    };
    return {
      options,
      provider: { ...order.provider },
      eligibilityByItem: itemEligibility(options),
      calculationId: null,
    };
  }

  async calculateReturn(
    input: ReturnCalculationRequest,
    context?: CommerceSourceContext,
  ): Promise<CommerceReturnCalculation | null> {
    assertSyntheticOrder(input.order);
    const order = input.order.order;
    if (input.returnItems.length < 1) return null;
    assertValidItemIds(order, input.returnItems.map((item) => item.itemId));
    const returnItems = input.returnItems.map((request) => {
      const item = order.items.find((candidate) => candidate.itemId === request.itemId)!;
      if (!Number.isInteger(request.quantity) || request.quantity < 1 || request.quantity > item.quantity) {
        throw new CommerceSourceError('INVALID_INPUT', 'Return quantities must be positive and no greater than the ordered quantity.');
      }
      return {
        itemId: request.itemId,
        quantity: request.quantity,
        refundAmount: moneyString(parseMoney(item.unitPrice) * request.quantity),
      };
    });

    const exchangeItems = (input.exchangeItems ?? []).map((request: ExchangeCalculationItem) => {
      const item = order.items.find((candidate) => candidate.itemId === request.itemId);
      if (!item || !Number.isInteger(request.quantity) || request.quantity < 1 || request.quantity > item.quantity) {
        throw new CommerceSourceError('INVALID_INPUT', 'Exchange quantities must be positive and no greater than the ordered quantity.');
      }
      const unitPrice = exchangeUnitPrice(request.itemId, request.providerVariantId);
      const originalUnitPrice = parseMoney(item.unitPrice);
      return {
        itemId: request.itemId,
        quantity: request.quantity,
        providerVariantId: request.providerVariantId,
        additionalCost: moneyString(Math.max(0, unitPrice - originalUnitPrice) * request.quantity),
      };
    });
    const shippingFee = input.returnShippingFee ?? '0.00';
    const shippingMinor = parseMoney(shippingFee);
    const refundMinor = returnItems.reduce((sum, item) => sum + parseMoney(item.refundAmount), 0);
    const additionalMinor = exchangeItems.reduce((sum, item) => sum + parseMoney(item.additionalCost), 0) + shippingMinor;
    const now = currentDate(context);
    return {
      providerCalculationId: `synthetic-calculation:${now.toISOString()}`,
      providerRevision: input.order.provider.providerRevision,
      refundAmount: moneyString(refundMinor),
      additionalCost: moneyString(additionalMinor),
      returnShippingFee: shippingFee,
      returnItems,
      exchangeItems,
    };
  }
}

export function createSyntheticCommerceSource() {
  return new SyntheticCommerceSource();
}

export const syntheticFixture = {
  orderId: SYNTHETIC_ORDER_ID,
  policyVersion: POLICY_VERSION,
  items: FIXTURE_ITEMS,
  expectedHeroRefund: formatMoney(7400),
};
