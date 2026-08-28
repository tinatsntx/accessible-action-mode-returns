const versionPatterns = {
  order: '^order-v[1-9]\\d*$',
  plan: '^plan-v[1-9]\\d*$',
} as const;

export const WEBMCP_TOOL_CONTRACTS = [
  {
    name: 'get_order',
    title: 'Get current order',
    description: "Read the shopper's current authenticated synthetic order, including delivered items, prices, versions, existing return state, and masked refund destination. Use this first. This tool is read-only and does not change the order.",
    inputSchema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', minLength: 1, maxLength: 80, description: 'The order ID visible in the active shopper workspace.' },
      },
      required: ['orderId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
  },
  {
    name: 'get_return_exchange_options',
    title: 'Get return and exchange options',
    description: 'Read merchant-authoritative eligibility, refund, exchange inventory, deadline, fee, and drop-off options for selected delivered items. Use after get_order and before staging. This tool is read-only and does not create or submit a return.',
    inputSchema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', minLength: 1, maxLength: 80 },
        itemIds: { type: 'array', minItems: 1, maxItems: 20, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 80 } },
        expectedOrderVersion: { type: 'string', pattern: versionPatterns.order, description: 'The exact orderVersion returned by get_order.' },
      },
      required: ['orderId', 'itemIds', 'expectedOrderVersion'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
  },
  {
    name: 'stage_resolution_plan',
    title: 'Stage a return and exchange plan',
    description: 'Create one reviewable draft from item-level intents and fallback rules in the active authenticated workspace. Staging records a proposal only: it does not approve, submit, refund, reserve real inventory, buy a label, or contact a merchant. The shopper must approve the exact unchanged plan on the ordinary page.',
    inputSchema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', minLength: 1, maxLength: 80 },
        expectedOrderVersion: { type: 'string', pattern: versionPatterns.order },
        intents: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: {
            type: 'object',
            properties: {
              itemId: { type: 'string', minLength: 1, maxLength: 80 },
              preferredOutcome: { type: 'string', enum: ['refund', 'exchange', 'keep'] },
              exchangeVariantId: { type: 'string', minLength: 1, maxLength: 80 },
              fallbackOutcome: { type: 'string', enum: ['refund', 'keep', 'none'] },
              maximumAdditionalCost: {
                type: 'string',
                pattern: '^(0|[1-9]\\d{0,5})\\.\\d{2}$',
                description: 'Non-negative decimal money string in order currency.',
              },
            },
            required: ['itemId', 'preferredOutcome'],
            additionalProperties: false,
          },
        },
        preferredReturnMethod: { type: 'string', enum: ['free_dropoff', 'mail', 'any_free_method'] },
      },
      required: ['orderId', 'expectedOrderVersion', 'intents'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, untrustedContentHint: true },
  },
  {
    name: 'get_resolution_plan',
    title: 'Get staged resolution plan',
    description: 'Read the same staged return-and-exchange plan shown on the ordinary page, including item outcomes, costs, approval status, expiry, versions, and stale conditions. This tool is read-only and cannot approve or apply the plan.',
    inputSchema: {
      type: 'object',
      properties: {
        planId: { type: 'string', minLength: 1, maxLength: 80 },
      },
      required: ['planId'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
  },
  {
    name: 'apply_approved_resolution',
    title: 'Apply approved resolution once',
    description: 'Apply an already page-approved, unexpired, unchanged plan exactly once in the active synthetic workspace. The server rechecks authorization, approval, policy, order and item versions, plan version, expiry, and idempotency. This records simulated effects only and never issues a real refund, reserves real inventory, creates a real label, or changes a production merchant order.',
    inputSchema: {
      type: 'object',
      properties: {
        planId: { type: 'string', minLength: 1, maxLength: 80 },
        expectedPlanVersion: { type: 'string', pattern: versionPatterns.plan },
        idempotencyKey: { type: 'string', minLength: 8, maxLength: 128, pattern: '^[A-Za-z0-9:_-]+$' },
      },
      required: ['planId', 'expectedPlanVersion', 'idempotencyKey'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, untrustedContentHint: true },
  },
] as const;

export type WebMcpToolName = typeof WEBMCP_TOOL_CONTRACTS[number]['name'];
