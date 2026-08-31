export type PreferredOutcome = 'refund' | 'exchange' | 'keep';
export type FallbackOutcome = 'refund' | 'keep' | 'none';
export type ResolvedOutcome = 'refund' | 'exchange' | 'keep' | 'blocked';
export type ReturnMethodPreference = 'free_dropoff' | 'mail' | 'any_free_method';
export type PlanStatus = 'staged' | 'approved' | 'rejected' | 'applied' | 'expired' | 'stale';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type ItemReturnStatus = 'none' | 'refund_pending' | 'exchange_reserved';
export type CommerceSourceMode = 'synthetic' | 'shopify_development';

export type CommerceSourceIndicator = {
  mode: CommerceSourceMode;
  label: 'Synthetic merchant' | 'Shopify development store';
  authoritativeRead: 'synthetic_policy' | 'shopify_admin_graphql';
  executionMode: 'simulated_only';
};

export type Principal = {
  id: string;
  email: string | null;
  displayName: string;
  localDevelopment: boolean;
};

export type OrderItem = {
  itemId: string;
  title: string;
  variantTitle: string;
  unitPrice: string;
  quantity: number;
  fulfillmentStatus: 'delivered' | 'in_transit';
  returnDeadline: string;
  returnStatus: ItemReturnStatus;
  itemVersion: string;
};

export type ExistingReturn = {
  itemId: string;
  outcome: 'refund' | 'exchange';
  status: ItemReturnStatus;
};

export type Order = {
  orderId: string;
  orderVersion: string;
  currency: 'USD';
  maskedRefundDestination: string;
  status: 'delivered' | 'resolution_applied';
  items: OrderItem[];
  existingReturns: ExistingReturn[];
  generatedAt: string;
  source: CommerceSourceIndicator;
  readOnly: true;
};

export type ExchangeVariant = {
  variantId: string;
  label: string;
  available: boolean;
  additionalCost: string;
};

export type Fee = {
  feeId: string;
  label: string;
  amount: string;
};

export type ItemOptions = {
  itemId: string;
  eligible: boolean;
  blockedReason: string | null;
  refundAmount: string;
  refundDestinationMasked: string;
  exchangeVariants: ExchangeVariant[];
  additionalAmountDue: string;
  fees: Fee[];
  deadline: string;
};

export type DropOffOption = {
  methodId: 'qr-dropoff-free' | 'mail-prepaid';
  type: 'free_dropoff' | 'mail';
  label: string;
  description: string;
  fee: string;
};

export type ReturnExchangeOptions = {
  orderId: string;
  orderVersion: string;
  optionsByItem: ItemOptions[];
  dropOffOptions: DropOffOption[];
  policyVersion: string;
  generatedAt: string;
  source: CommerceSourceIndicator;
  readOnly: true;
};

export type ResolutionIntent = {
  itemId: string;
  preferredOutcome: PreferredOutcome;
  exchangeVariantId?: string;
  fallbackOutcome?: FallbackOutcome;
  maximumAdditionalCost?: string;
};

export type ItemResolution = {
  itemId: string;
  title: string;
  itemVersion: string;
  preferredOutcome: PreferredOutcome;
  resolvedOutcome: ResolvedOutcome;
  exchangeVariantId: string | null;
  exchangeVariantLabel: string | null;
  fallbackOutcome: FallbackOutcome | null;
  refundAmount: string;
  additionalCost: string;
  fee: string;
  policyRuleIds: string[];
  rationale: string;
  blockedReason: string | null;
};

export type ExactDiff = {
  itemId: string;
  before: string;
  after: string;
};

export type BlockedItem = {
  itemId: string;
  reason: string;
};

export type ResolutionPlan = {
  planId: string;
  planVersion: string;
  status: PlanStatus;
  approvalStatus: ApprovalStatus;
  approvedByMasked: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  expiresAt: string;
  expectedOrderVersion: string;
  policyVersion: string;
  summary: string;
  itemResolutions: ItemResolution[];
  returnMethod: DropOffOption | null;
  totalRefund: string;
  totalAdditionalCost: string;
  fees: Fee[];
  blockedItems: BlockedItem[];
  exactDiff: ExactDiff[];
  requiresPageApproval: true;
  submitted: boolean;
  createdAt: string;
  appliedAt: string | null;
};

export type AppliedResolution = {
  resolutionId: string;
  status: 'applied';
  appliedAt: string;
  orderVersionBefore: string;
  orderVersionAfter: string;
  refundPending: string;
  exchangeReserved: string | null;
  dropOffMethod: string | null;
  qrCodeReference: string | null;
  auditEventIds: string[];
  sourceMode: CommerceSourceMode;
  executionMode: 'simulated_only';
  simulatedOnly: true;
};

export type AuditEvent = {
  eventId: string;
  sequence: number;
  eventType: string;
  toolName: string | null;
  resourceType: string;
  resourceId: string | null;
  actorLabel: string;
  outcome: 'success' | 'rejected';
  details: Record<string, unknown>;
  createdAt: string;
};

export type WorkspaceSnapshot = {
  store: {
    id: string;
    name: string;
    dataMode: CommerceSourceMode;
  };
  source: CommerceSourceIndicator;
  viewer: {
    actorId: string;
    displayName: string;
    localDevelopment: boolean;
  };
  order: Order;
  options: ReturnExchangeOptions;
  plans: ResolutionPlan[];
  auditEvents: AuditEvent[];
  generatedAt: string;
  readOnly: true;
};

export type ApiFailure = {
  error: {
    code: string;
    message: string;
    resourceId?: string;
    currentVersion?: string;
    requiredAction: string;
    retryable: boolean;
    details?: Record<string, unknown>;
  };
};
