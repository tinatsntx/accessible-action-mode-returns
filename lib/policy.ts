import type {
  BlockedItem,
  CommerceSourceIndicator,
  DropOffOption,
  ExactDiff,
  Fee,
  ItemResolution,
  Order,
  ResolutionIntent,
  ReturnExchangeOptions,
  ReturnMethodPreference,
} from './contracts';

export const POLICY_VERSION = 'aam-returns-policy-v1';
export const PLAN_TTL_MS = 15 * 60 * 1000;
export const SYNTHETIC_ORDER_ID = 'AAM-2048';
export const SYNTHETIC_SOURCE: CommerceSourceIndicator = {
  mode: 'synthetic',
  label: 'Synthetic merchant',
  authoritativeRead: 'synthetic_policy',
  executionMode: 'simulated_only',
};
export const ITEM_IDS = {
  jacket: 'ITEM-JACKET',
  shoes: 'ITEM-SHOES',
  coffee: 'ITEM-COFFEE',
} as const;

export function formatMoney(minor: number) {
  return `$${(minor / 100).toFixed(2)}`;
}

export function moneyString(minor: number) {
  return (minor / 100).toFixed(2);
}

export function parseMoney(value: string) {
  if (!/^(0|[1-9]\d{0,5})\.\d{2}$/.test(value)) {
    throw new Error('Money values must use a non-negative decimal string with exactly two places.');
  }
  const [whole, cents] = value.split('.');
  return Number(whole) * 100 + Number(cents);
}

export function getReturnExchangeOptions(order: Order, now = new Date()): ReturnExchangeOptions {
  const dropOffOptions: DropOffOption[] = [
    {
      methodId: 'qr-dropoff-free',
      type: 'free_dropoff',
      label: 'Free QR drop-off',
      description: 'Bring unpackaged items to a participating drop-off counter and show a QR code.',
      fee: '0.00',
    },
    {
      methodId: 'mail-prepaid',
      type: 'mail',
      label: 'Prepaid mail return',
      description: 'Print a prepaid label and use your own packaging.',
      fee: '6.00',
    },
  ];

  return {
    orderId: order.orderId,
    orderVersion: order.orderVersion,
    optionsByItem: order.items.map((item) => {
      const deadlineOpen = now.getTime() < new Date(item.returnDeadline).getTime();
      const unused = item.returnStatus === 'none';
      const eligible = item.fulfillmentStatus === 'delivered' && deadlineOpen && unused;
      let blockedReason: string | null = null;
      if (item.fulfillmentStatus !== 'delivered') blockedReason = 'The item has not been delivered.';
      else if (!deadlineOpen) blockedReason = 'The return deadline has passed.';
      else if (!unused) blockedReason = 'A return or exchange is already pending for this item.';
      const exchangeVariants = item.itemId === ITEM_IDS.shoes
        ? [{ variantId: 'SHOES-SIZE-9', label: 'Stone · Size 9', available: eligible, additionalCost: '0.00' }]
        : [];
      return {
        itemId: item.itemId,
        eligible,
        blockedReason,
        refundAmount: eligible ? moneyString(parseMoney(item.unitPrice) * item.quantity) : '0.00',
        refundDestinationMasked: order.maskedRefundDestination,
        exchangeVariants,
        additionalAmountDue: exchangeVariants[0]?.additionalCost ?? '0.00',
        fees: [{ feeId: 'mail-return-fee', label: 'Mail return fee', amount: '6.00' }],
        deadline: item.returnDeadline,
      };
    }),
    dropOffOptions,
    policyVersion: POLICY_VERSION,
    generatedAt: now.toISOString(),
    source: order.source,
    readOnly: true,
  };
}

function fallbackResolution(
  intent: ResolutionIntent,
  item: Order['items'][number],
  reason: string,
): Omit<ItemResolution, 'fee'> {
  const fallback = intent.fallbackOutcome ?? 'none';
  if (fallback === 'refund') {
    return {
      itemId: item.itemId,
      title: item.title,
      itemVersion: item.itemVersion,
      preferredOutcome: intent.preferredOutcome,
      resolvedOutcome: 'refund',
      exchangeVariantId: null,
      exchangeVariantLabel: null,
      fallbackOutcome: fallback,
      refundAmount: moneyString(parseMoney(item.unitPrice) * item.quantity),
      additionalCost: '0.00',
      policyRuleIds: ['AAM-POL-EXCHANGE-001', 'AAM-POL-FALLBACK-001'],
      rationale: `${reason} The shopper-authorized refund fallback was selected.`,
      blockedReason: null,
    };
  }
  if (fallback === 'keep') {
    return {
      itemId: item.itemId,
      title: item.title,
      itemVersion: item.itemVersion,
      preferredOutcome: intent.preferredOutcome,
      resolvedOutcome: 'keep',
      exchangeVariantId: null,
      exchangeVariantLabel: null,
      fallbackOutcome: fallback,
      refundAmount: '0.00',
      additionalCost: '0.00',
      policyRuleIds: ['AAM-POL-EXCHANGE-001', 'AAM-POL-FALLBACK-002'],
      rationale: `${reason} The shopper-authorized keep fallback was selected.`,
      blockedReason: null,
    };
  }
  return {
    itemId: item.itemId,
    title: item.title,
    itemVersion: item.itemVersion,
    preferredOutcome: intent.preferredOutcome,
    resolvedOutcome: 'blocked',
    exchangeVariantId: intent.exchangeVariantId ?? null,
    exchangeVariantLabel: null,
    fallbackOutcome: fallback,
    refundAmount: '0.00',
    additionalCost: '0.00',
    policyRuleIds: ['AAM-POL-EXCHANGE-001'],
    rationale: reason,
    blockedReason: `${reason} No permitted fallback was supplied.`,
  };
}

function resolveItem(
  order: Order,
  options: ReturnExchangeOptions,
  intent: ResolutionIntent,
): Omit<ItemResolution, 'fee'> {
  const item = order.items.find((candidate) => candidate.itemId === intent.itemId)!;
  const option = options.optionsByItem.find((candidate) => candidate.itemId === intent.itemId)!;
  if (intent.preferredOutcome === 'keep') {
    return {
      itemId: item.itemId,
      title: item.title,
      itemVersion: item.itemVersion,
      preferredOutcome: 'keep',
      resolvedOutcome: 'keep',
      exchangeVariantId: null,
      exchangeVariantLabel: null,
      fallbackOutcome: null,
      refundAmount: '0.00',
      additionalCost: '0.00',
      policyRuleIds: ['AAM-POL-KEEP-001'],
      rationale: 'The shopper asked to keep this item, so no return action is staged.',
      blockedReason: null,
    };
  }
  if (!option.eligible) {
    return {
      itemId: item.itemId,
      title: item.title,
      itemVersion: item.itemVersion,
      preferredOutcome: intent.preferredOutcome,
      resolvedOutcome: 'blocked',
      exchangeVariantId: intent.exchangeVariantId ?? null,
      exchangeVariantLabel: null,
      fallbackOutcome: intent.fallbackOutcome ?? null,
      refundAmount: '0.00',
      additionalCost: '0.00',
      policyRuleIds: ['AAM-POL-ELIGIBILITY-001'],
      rationale: 'Merchant policy does not currently permit a return action for this item.',
      blockedReason: option.blockedReason ?? 'This item is not currently eligible.',
    };
  }
  if (intent.preferredOutcome === 'refund') {
    return {
      itemId: item.itemId,
      title: item.title,
      itemVersion: item.itemVersion,
      preferredOutcome: 'refund',
      resolvedOutcome: 'refund',
      exchangeVariantId: null,
      exchangeVariantLabel: null,
      fallbackOutcome: null,
      refundAmount: option.refundAmount,
      additionalCost: '0.00',
      policyRuleIds: ['AAM-POL-RETURN-001'],
      rationale: options.source.mode === 'shopify_development'
        ? 'Shopify currently marks this delivered item returnable; its Admin returnability response did not include a deadline.'
        : `This delivered item is returnable through ${new Date(option.deadline).toLocaleDateString('en-US')}.`,
      blockedReason: null,
    };
  }

  const variant = option.exchangeVariants.find((candidate) => candidate.variantId === intent.exchangeVariantId);
  if (!variant?.available) {
    return fallbackResolution(intent, item, 'The requested exchange variant is unavailable.');
  }
  const maximum = parseMoney(intent.maximumAdditionalCost ?? '0.00');
  const additional = parseMoney(variant.additionalCost);
  if (additional > maximum) {
    return fallbackResolution(
      intent,
      item,
      `The exchange would cost ${formatMoney(additional)}, above the shopper limit of ${formatMoney(maximum)}.`,
    );
  }
  return {
    itemId: item.itemId,
    title: item.title,
    itemVersion: item.itemVersion,
    preferredOutcome: 'exchange',
    resolvedOutcome: 'exchange',
    exchangeVariantId: variant.variantId,
    exchangeVariantLabel: variant.label,
    fallbackOutcome: intent.fallbackOutcome ?? null,
    refundAmount: '0.00',
    additionalCost: variant.additionalCost,
    policyRuleIds: ['AAM-POL-EXCHANGE-001', 'AAM-POL-COST-CAP-001'],
    rationale: `The requested ${variant.label} variant is available and costs no more than the shopper-authorized limit.`,
    blockedReason: null,
  };
}

export type PlanCalculation = {
  itemResolutions: ItemResolution[];
  returnMethod: DropOffOption | null;
  totalRefund: string;
  totalAdditionalCost: string;
  fees: Fee[];
  blockedItems: BlockedItem[];
  exactDiff: ExactDiff[];
  summary: string;
};

export function calculateResolutionPlan(
  order: Order,
  options: ReturnExchangeOptions,
  intents: ResolutionIntent[],
  preferredReturnMethod: ReturnMethodPreference = 'any_free_method',
): PlanCalculation {
  const intentByItem = new Map(intents.map((intent) => [intent.itemId, intent]));
  const allIntents = order.items.map((item) => intentByItem.get(item.itemId) ?? ({
    itemId: item.itemId,
    preferredOutcome: 'keep' as const,
  }));
  const preliminary = allIntents.map((intent) => resolveItem(order, options, intent));
  const needsReturnMethod = preliminary.some((resolution) => resolution.resolvedOutcome === 'refund' || resolution.resolvedOutcome === 'exchange');
  const returnMethod = needsReturnMethod
    ? preferredReturnMethod === 'mail'
      ? options.dropOffOptions.find((method) => method.type === 'mail') ?? null
      : options.dropOffOptions.find((method) => method.type === 'free_dropoff' && parseMoney(method.fee) === 0) ?? null
    : null;
  const methodBlocked = needsReturnMethod && !returnMethod;
  const methodFeeMinor = returnMethod ? parseMoney(returnMethod.fee) : 0;
  const firstActionable = preliminary.findIndex((resolution) => resolution.resolvedOutcome === 'refund' || resolution.resolvedOutcome === 'exchange');
  const itemResolutions = preliminary.map((resolution, index) => ({
    ...resolution,
    fee: index === firstActionable ? moneyString(methodFeeMinor) : '0.00',
  }));
  const blockedItems = itemResolutions
    .filter((resolution) => resolution.resolvedOutcome === 'blocked')
    .map((resolution) => ({ itemId: resolution.itemId, reason: resolution.blockedReason! }));
  if (methodBlocked) {
    blockedItems.push({ itemId: 'RETURN-METHOD', reason: 'No merchant-authorized return method matches this request.' });
  }
  const totalRefundMinor = itemResolutions.reduce((sum, resolution) => sum + parseMoney(resolution.refundAmount), 0);
  const totalAdditionalMinor = itemResolutions.reduce((sum, resolution) => sum + parseMoney(resolution.additionalCost), 0) + methodFeeMinor;
  const fees = methodFeeMinor > 0 && returnMethod
    ? [{ feeId: 'selected-return-method-fee', label: `${returnMethod.label} fee`, amount: returnMethod.fee }]
    : [];
  const exactDiff = itemResolutions.map((resolution) => ({
    itemId: resolution.itemId,
    before: 'Delivered · no return started',
    after: resolution.resolvedOutcome === 'refund'
      ? `Refund ${formatMoney(parseMoney(resolution.refundAmount))} pending after drop-off`
      : resolution.resolvedOutcome === 'exchange'
        ? `Exchange reserved for ${resolution.exchangeVariantLabel}`
        : resolution.resolvedOutcome === 'keep'
          ? 'Keep item · no change'
          : `Blocked · ${resolution.blockedReason}`,
  }));
  const actionSummary = itemResolutions.map((resolution) => {
    if (resolution.resolvedOutcome === 'refund') return `${resolution.title}: refund ${formatMoney(parseMoney(resolution.refundAmount))}`;
    if (resolution.resolvedOutcome === 'exchange') return `${resolution.title}: exchange for ${resolution.exchangeVariantLabel}`;
    if (resolution.resolvedOutcome === 'keep') return `${resolution.title}: keep`;
    return `${resolution.title}: blocked`;
  }).join('; ');
  const summary = `${actionSummary}. ${returnMethod ? `Return method: ${returnMethod.label}. ` : ''}Total refund ${formatMoney(totalRefundMinor)}; additional cost ${formatMoney(totalAdditionalMinor)}. Not submitted.`;
  return {
    itemResolutions,
    returnMethod,
    totalRefund: moneyString(totalRefundMinor),
    totalAdditionalCost: moneyString(totalAdditionalMinor),
    fees,
    blockedItems,
    exactDiff,
    summary,
  };
}
