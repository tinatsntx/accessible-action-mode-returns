import { describe, expect, it } from 'vitest';
import type { Order, ResolutionIntent, ReturnExchangeOptions } from '../lib/contracts';
import {
  calculateResolutionPlan,
  getReturnExchangeOptions,
  ITEM_IDS,
  moneyString,
  parseMoney,
  POLICY_VERSION,
  SYNTHETIC_SOURCE,
  SYNTHETIC_ORDER_ID,
} from '../lib/policy';

const now = new Date('2026-08-28T15:00:00.000Z');

function order(overrides: Partial<Order> = {}): Order {
  return {
    orderId: SYNTHETIC_ORDER_ID,
    orderVersion: 'order-v1',
    currency: 'USD',
    maskedRefundDestination: 'Original payment method (synthetic, masked)',
    status: 'delivered',
    items: [
      {
        itemId: ITEM_IDS.jacket,
        title: 'Blue field jacket',
        variantTitle: 'Midnight blue · Medium',
        unitPrice: '74.00',
        quantity: 1,
        fulfillmentStatus: 'delivered',
        returnDeadline: '2026-09-30T23:59:59.000Z',
        returnStatus: 'none',
        itemVersion: 'item-v1',
      },
      {
        itemId: ITEM_IDS.shoes,
        title: 'Everyday running shoes',
        variantTitle: 'Stone · Size 8.5',
        unitPrice: '96.00',
        quantity: 1,
        fulfillmentStatus: 'delivered',
        returnDeadline: '2026-09-30T23:59:59.000Z',
        returnStatus: 'none',
        itemVersion: 'item-v1',
      },
      {
        itemId: ITEM_IDS.coffee,
        title: 'Countertop coffee maker',
        variantTitle: 'Matte black',
        unitPrice: '119.00',
        quantity: 1,
        fulfillmentStatus: 'delivered',
        returnDeadline: '2026-09-30T23:59:59.000Z',
        returnStatus: 'none',
        itemVersion: 'item-v1',
      },
    ],
    existingReturns: [],
    generatedAt: now.toISOString(),
    readOnly: true,
    ...overrides,
    source: overrides.source ?? SYNTHETIC_SOURCE,
  };
}

const heroIntents: ResolutionIntent[] = [
  { itemId: ITEM_IDS.jacket, preferredOutcome: 'refund' },
  {
    itemId: ITEM_IDS.shoes,
    preferredOutcome: 'exchange',
    exchangeVariantId: 'SHOES-SIZE-9',
    fallbackOutcome: 'refund',
    maximumAdditionalCost: '0.00',
  },
  { itemId: ITEM_IDS.coffee, preferredOutcome: 'keep' },
];

describe('deterministic return and exchange policy', () => {
  it('uses integer minor-unit arithmetic and rejects ambiguous money strings', () => {
    expect(parseMoney('74.00') + parseMoney('96.00')).toBe(17_000);
    expect(moneyString(17_000)).toBe('170.00');
    expect(parseMoney('0.00')).toBe(0);
    expect(() => parseMoney('-1.00')).toThrow();
    expect(() => parseMoney('1.001')).toThrow();
    expect(() => parseMoney('1')).toThrow();
  });

  it('returns authoritative eligibility, exchange inventory, deadline, and masked destination', () => {
    const options = getReturnExchangeOptions(order(), now);
    expect(options).toMatchObject({
      orderId: SYNTHETIC_ORDER_ID,
      orderVersion: 'order-v1',
      policyVersion: POLICY_VERSION,
      readOnly: true,
    });
    expect(options.optionsByItem.find((item) => item.itemId === ITEM_IDS.jacket)).toMatchObject({
      eligible: true,
      refundAmount: '74.00',
      refundDestinationMasked: 'Original payment method (synthetic, masked)',
    });
    expect(options.optionsByItem.find((item) => item.itemId === ITEM_IDS.shoes)?.exchangeVariants[0]).toEqual({
      variantId: 'SHOES-SIZE-9',
      label: 'Stone · Size 9',
      available: true,
      additionalCost: '0.00',
    });
  });

  it.each([
    ['deadline passed', { returnDeadline: '2026-08-28T14:59:59.000Z' }],
    ['already returned', { returnStatus: 'refund_pending' as const }],
    ['not delivered', { fulfillmentStatus: 'in_transit' as const }],
  ])('blocks an ineligible item when %s', (_label, itemOverride) => {
    const base = order();
    const changed = order({ items: base.items.map((item, index) => index === 0 ? { ...item, ...itemOverride } : item) });
    const option = getReturnExchangeOptions(changed, now).optionsByItem[0];
    expect(option.eligible).toBe(false);
    expect(option.blockedReason).toBeTruthy();
  });

  it('builds the exact AAM-2048 hero plan without business side effects', () => {
    const currentOrder = order();
    const plan = calculateResolutionPlan(currentOrder, getReturnExchangeOptions(currentOrder, now), heroIntents, 'any_free_method');
    expect(plan).toMatchObject({
      totalRefund: '74.00',
      totalAdditionalCost: '0.00',
      blockedItems: [],
      fees: [],
      returnMethod: { methodId: 'qr-dropoff-free', type: 'free_dropoff', fee: '0.00' },
    });
    expect(plan.itemResolutions.map((item) => [item.itemId, item.resolvedOutcome])).toEqual([
      [ITEM_IDS.jacket, 'refund'],
      [ITEM_IDS.shoes, 'exchange'],
      [ITEM_IDS.coffee, 'keep'],
    ]);
    expect(plan.summary).toContain('Not submitted.');
    expect(currentOrder.items.every((item) => item.returnStatus === 'none')).toBe(true);
  });

  it('multiplies refundable unit price by quantity in minor units', () => {
    const base = order();
    const multi = order({ items: base.items.map((item, index) => index === 0 ? { ...item, quantity: 2 } : item) });
    const plan = calculateResolutionPlan(multi, getReturnExchangeOptions(multi, now), heroIntents);
    expect(plan.itemResolutions[0].refundAmount).toBe('148.00');
    expect(plan.totalRefund).toBe('148.00');
  });

  it('uses the shopper-authorized refund fallback if exchange inventory disappears', () => {
    const currentOrder = order();
    const options = getReturnExchangeOptions(currentOrder, now);
    const changed: ReturnExchangeOptions = {
      ...options,
      optionsByItem: options.optionsByItem.map((item) => item.itemId === ITEM_IDS.shoes
        ? { ...item, exchangeVariants: item.exchangeVariants.map((variant) => ({ ...variant, available: false })) }
        : item),
    };
    const plan = calculateResolutionPlan(currentOrder, changed, heroIntents);
    expect(plan.itemResolutions.find((item) => item.itemId === ITEM_IDS.shoes)).toMatchObject({
      resolvedOutcome: 'refund',
      fallbackOutcome: 'refund',
      refundAmount: '96.00',
    });
    expect(plan.totalRefund).toBe('170.00');
  });

  it('blocks an unavailable exchange when no fallback is permitted', () => {
    const currentOrder = order();
    const options = getReturnExchangeOptions(currentOrder, now);
    const changed: ReturnExchangeOptions = {
      ...options,
      optionsByItem: options.optionsByItem.map((item) => item.itemId === ITEM_IDS.shoes
        ? { ...item, exchangeVariants: [] }
        : item),
    };
    const plan = calculateResolutionPlan(currentOrder, changed, [{
      itemId: ITEM_IDS.shoes,
      preferredOutcome: 'exchange',
      exchangeVariantId: 'SHOES-SIZE-9',
      fallbackOutcome: 'none',
      maximumAdditionalCost: '0.00',
    }]);
    expect(plan.itemResolutions.find((item) => item.itemId === ITEM_IDS.shoes)?.resolvedOutcome).toBe('blocked');
    expect(plan.blockedItems).toHaveLength(1);
  });

  it('charges exactly the selected mail fee', () => {
    const currentOrder = order();
    const plan = calculateResolutionPlan(currentOrder, getReturnExchangeOptions(currentOrder, now), heroIntents, 'mail');
    expect(plan.returnMethod).toMatchObject({ methodId: 'mail-prepaid', fee: '6.00' });
    expect(plan.totalAdditionalCost).toBe('6.00');
    expect(plan.fees).toEqual([{ feeId: 'selected-return-method-fee', label: 'Prepaid mail return fee', amount: '6.00' }]);
  });

  it('treats the expiry boundary as closed', () => {
    const currentOrder = order();
    expect(getReturnExchangeOptions(currentOrder, new Date('2026-09-30T23:59:58.999Z')).optionsByItem[0].eligible).toBe(true);
    expect(getReturnExchangeOptions(currentOrder, new Date('2026-09-30T23:59:59.000Z')).optionsByItem[0].eligible).toBe(false);
  });
});
