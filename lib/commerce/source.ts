import type {
  CommerceSourceIndicator,
  Order,
  ReturnExchangeOptions,
} from '../contracts';

/**
 * The external source is intentionally a read boundary. Approval, plan
 * persistence, and apply remain owned by the application repository. In
 * particular, a source cannot expose a provider mutation by accident.
 */
export type CommerceSourceKind = 'synthetic' | 'shopify_development';

export type CommerceSourceContext = {
  now?: Date;
  signal?: AbortSignal;
};

export type CommerceItemReference = {
  providerItemId: string;
  providerVariantId: string;
  providerProductId: string;
  fulfillmentLineItemIds: string[];
};

export type CommerceProviderMetadata = {
  provider: CommerceSourceKind;
  source: CommerceSourceIndicator;
  providerOrderId: string;
  providerOrderName: string;
  /** A provider revision used by the caller for optimistic concurrency. */
  providerRevision: string;
  fixtureVerified: boolean;
  /** Shopify Admin returnable fulfillments do not expose a deadline. */
  deadlineKnown: boolean;
};

export type CommerceOrderRead = {
  order: Order;
  provider: CommerceProviderMetadata;
  itemReferences: Record<string, CommerceItemReference>;
};

export type CommerceItemEligibility = {
  itemId: string;
  providerEligible: boolean;
  returnableQuantity: number;
  /** The provider source is allowed to explain a blocked item, but not to
   * provide arbitrary merchant prose to a tool result. */
  reason: string | null;
};

export type CommerceOptionsRead = {
  options: ReturnExchangeOptions;
  provider: CommerceProviderMetadata;
  eligibilityByItem: CommerceItemEligibility[];
  calculationId: string | null;
};

export type ReturnCalculationItem = {
  itemId: string;
  quantity: number;
};

export type ExchangeCalculationItem = {
  itemId: string;
  quantity: number;
  providerVariantId: string;
};

export type ReturnCalculationRequest = {
  order: CommerceOrderRead;
  returnItems: ReturnCalculationItem[];
  exchangeItems?: ExchangeCalculationItem[];
  /** A fixed USD amount. Zero is omitted from the Shopify input. */
  returnShippingFee?: string;
};

export type ReturnCalculationItemResult = {
  itemId: string;
  quantity: number;
  refundAmount: string;
};

export type ExchangeCalculationItemResult = {
  itemId: string;
  quantity: number;
  providerVariantId: string;
  additionalCost: string;
};

export type CommerceReturnCalculation = {
  providerCalculationId: string;
  providerRevision: string;
  refundAmount: string;
  additionalCost: string;
  returnShippingFee: string;
  returnItems: ReturnCalculationItemResult[];
  exchangeItems: ExchangeCalculationItemResult[];
};

export interface CommerceSource {
  readonly kind: CommerceSourceKind;
  /** True only for a source that returns deterministic local data. */
  readonly simulatedOnly: boolean;
  /** This source deliberately has no write or apply capability. */
  readonly readOnly: true;

  getOrder(orderId: string, context?: CommerceSourceContext): Promise<CommerceOrderRead>;

  getReturnExchangeOptions(
    order: CommerceOrderRead,
    itemIds: readonly string[],
    context?: CommerceSourceContext,
  ): Promise<CommerceOptionsRead>;

  calculateReturn(
    input: ReturnCalculationRequest,
    context?: CommerceSourceContext,
  ): Promise<CommerceReturnCalculation | null>;
}

export class CommerceSourceError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, options: { retryable?: boolean } = {}) {
    super(message);
    this.name = 'CommerceSourceError';
    this.code = code;
    this.retryable = options.retryable ?? false;
  }
}
