# WebMCP Tool Contracts

## Tool-design rules

- Names must be specific and action-oriented.
- Descriptions must state when to use the tool, whether it changes state, and what it does not do.
- Read tools return the minimum data needed.
- Staging is not execution.
- Approval is never exposed as a WebMCP tool.
- Apply requires a page-approved proposal and deterministic preconditions.
- Tool outputs that include merchant-authored free text should use `untrustedContentHint: true`.
- Do not rely on annotations as authorization.

## 1. `get_order`

**Risk:** Read-only
**Annotation:** `readOnlyHint: true`

### Description

> Read the shopper's current authenticated synthetic order, including item IDs, delivered quantities, prices, order version, existing return state, and masked refund destination. Use this before requesting options or staging a plan. This tool does not change the order.

### Input

```json
{
  "type": "object",
  "properties": {
    "orderId": {
      "type": "string",
      "description": "The order ID visible in the active shopper workspace."
    }
  },
  "required": ["orderId"],
  "additionalProperties": false
}
```

### Output

```text
orderId
orderVersion
currency
maskedRefundDestination
items[]
existingReturns[]
generatedAt
readOnly: true
```

## 2. `get_return_exchange_options`

**Risk:** Read-only
**Annotation:** `readOnlyHint: true`

### Description

> Return the merchant-authoritative return, refund, exchange, deadline, fee, and drop-off options currently available for selected delivered order items. Use this after reading the order and before staging a plan. This tool does not create or submit a return.

### Input

```json
{
  "type": "object",
  "properties": {
    "orderId": { "type": "string" },
    "itemIds": {
      "type": "array",
      "items": { "type": "string" },
      "minItems": 1,
      "uniqueItems": true
    },
    "expectedOrderVersion": { "type": "string" }
  },
  "required": ["orderId", "itemIds", "expectedOrderVersion"],
  "additionalProperties": false
}
```

### Output

```text
orderId
orderVersion
optionsByItem[]
dropOffOptions[]
policyVersion
generatedAt
readOnly: true
```

Each item option includes:

```text
eligible
blockedReason
refundAmount
refundDestinationMasked
exchangeVariants[]
additionalAmountDue
fees[]
deadline
```

## 3. `stage_resolution_plan`

**Risk:** Draft-state mutation only
**Annotation:** `readOnlyHint: false`

### Description

> Create a reviewable draft return-and-exchange plan from the shopper's stated item-level intents and fallback rules. This tool records a proposal in the active workspace but does not submit a return, reserve inventory, issue a refund, purchase a label, or contact a merchant. The shopper must approve the exact plan on the ordinary page before it can be applied.

### Input

```json
{
  "type": "object",
  "properties": {
    "orderId": { "type": "string" },
    "expectedOrderVersion": { "type": "string" },
    "intents": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "properties": {
          "itemId": { "type": "string" },
          "preferredOutcome": {
            "type": "string",
            "enum": ["refund", "exchange", "keep"]
          },
          "exchangeVariantId": { "type": "string" },
          "fallbackOutcome": {
            "type": "string",
            "enum": ["refund", "keep", "none"]
          },
          "maximumAdditionalCost": {
            "type": "string",
            "description": "Decimal money string in order currency."
          }
        },
        "required": ["itemId", "preferredOutcome"],
        "additionalProperties": false
      }
    },
    "preferredReturnMethod": {
      "type": "string",
      "enum": ["free_dropoff", "mail", "any_free_method"]
    }
  },
  "required": ["orderId", "expectedOrderVersion", "intents"],
  "additionalProperties": false
}
```

### Output

```text
planId
planVersion
status: staged
expiresAt
expectedOrderVersion
itemResolutions[]
returnMethod
totalRefund
totalAdditionalCost
fees[]
blockedItems[]
summary
exactDiff
requiresPageApproval: true
submitted: false
```

## 4. `get_resolution_plan`

**Risk:** Read-only
**Annotation:** `readOnlyHint: true`

### Description

> Read one staged return-and-exchange plan, including its current version, item outcomes, costs, approval status, expiry, and any stale or blocked condition. Use this to inspect the same plan the shopper sees on the ordinary page. This tool does not approve or apply the plan.

### Input

```json
{
  "type": "object",
  "properties": {
    "planId": { "type": "string" }
  },
  "required": ["planId"],
  "additionalProperties": false
}
```

### Output

```text
planId
planVersion
status
approvalStatus
approvedByMasked
approvedAt
expiresAt
expectedOrderVersion
summary
itemResolutions[]
totalRefund
totalAdditionalCost
fees[]
blockedItems[]
readOnly: true
```

## 5. `apply_approved_resolution`

**Risk:** Consequential synthetic mutation
**Annotation:** `readOnlyHint: false`

### Description

> Apply an already approved, unexpired return-and-exchange plan exactly once in the active synthetic workspace. Use only after the shopper has approved the exact plan on the ordinary page. The server rechecks authorization, approval, policy, order version, plan version, expiry, and idempotency. This hackathon tool records a simulated return and exchange; it does not issue a real refund, reserve real inventory, create a real shipping label, or modify a production merchant order.

### Input

```json
{
  "type": "object",
  "properties": {
    "planId": { "type": "string" },
    "expectedPlanVersion": { "type": "string" },
    "idempotencyKey": {
      "type": "string",
      "minLength": 8,
      "maxLength": 128
    }
  },
  "required": ["planId", "expectedPlanVersion", "idempotencyKey"],
  "additionalProperties": false
}
```

### Output on success

```text
resolutionId
status: applied
appliedAt
orderVersionBefore
orderVersionAfter
refundPending
exchangeReserved
dropOffMethod
qrCodeReference
auditEventIds[]
```

### Structured failures

```text
APPROVAL_REQUIRED
PLAN_REJECTED
PLAN_EXPIRED
STALE_ORDER
STALE_PLAN
POLICY_CHANGED
DUPLICATE_EXECUTION
UNAUTHORIZED
INVALID_INPUT
```

Every failure must explain the required recovery action and produce no partial mutation.
