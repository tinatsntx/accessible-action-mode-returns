# Technical Specification

## Architecture goal

Reuse the proven Intake Rescue infrastructure without preserving its healthcare domain model.

```text
ChatGPT browser agent
        ↓ WebMCP
Page-registered tools
        ↓
Server workflow services
        ↓
Deterministic order / policy / proposal logic
        ↓
D1 synthetic workspace
        ↕
Ordinary accessible shopper page
```

## Stack

Keep the existing stack unless a blocker is verified:

- Vinext/React
- TypeScript
- ChatGPT Sites-compatible deployment
- D1
- Vitest
- Browser/end-to-end tests
- `document.modelContext.registerTool(...)`

## Domain model

### `shopper_workspaces`

```text
workspace_id
authenticated_user_id
created_at
updated_at
```

### `orders`

```text
order_id
workspace_id
order_version
currency
masked_refund_destination
status
created_at
updated_at
```

### `order_items`

```text
item_id
order_id
title
variant_title
unit_price_minor
quantity
fulfillment_status
return_deadline
return_status
item_version
```

### `return_policies`

```text
policy_version
workspace_id
effective_at
rules_json
```

### `resolution_plans`

```text
plan_id
workspace_id
order_id
plan_version
expected_order_version
policy_version
item_versions_json
intents_json
status
summary
total_refund_minor
total_additional_cost_minor
return_method
fees_json
blocked_items_json
exact_diff_json
expires_at
created_by
approved_by
approved_plan_version
approved_at
rejected_by
rejected_at
rejection_reason
applied_at
created_at
updated_at
```

### `resolution_actions`

```text
action_id
plan_id
item_id
item_version
preferred_outcome
resolved_outcome
exchange_variant_id
exchange_variant_label
fallback_outcome
refund_minor
additional_cost_minor
fee_minor
policy_rule_ids
rationale
blocked_reason
status
created_at
applied_at
```

### `resolution_executions`

```text
execution_id
plan_id
workspace_id
idempotency_key
order_version_before
order_version_after
status
result_json
created_at
```

### `resolution_audit_events`

```text
event_id
workspace_id
sequence
event_type
tool_name
resource_type
resource_id
resource_version_before
resource_version_after
actor_id
arguments_hash
outcome
created_at
```

The historical migrations already own a legacy `audit_events` table. The returns domain therefore uses the distinct `resolution_audit_events` name. Migration `0004` adds the returns schema without deleting or rewriting historical tables.

## Money

- Store money as integer minor units.
- Format only at the interface boundary.
- No floating-point business arithmetic.
- Total refund and additional cost are deterministic.
- Agent prose is never authoritative for money.

## Policy engine

Rules decide:

- Whether an item is fulfilled and returnable.
- Whether the return deadline is open.
- Whether an exchange variant is available.
- Whether the exchange has an additional cost.
- Whether the shopper's maximum additional cost permits the exchange.
- Whether the fallback outcome is allowed.
- Which return methods are free.
- Whether any fee applies.
- Whether the plan can be staged.
- Whether a staged plan remains valid at apply time.

Every resolution action includes rule IDs and a plain-language rationale.

## Proposal lifecycle

```text
none
→ staged
→ approved | rejected | expired | stale
→ applied
```

Requirements:

- Staging captures order version and item versions.
- Approval captures plan version and authenticated user.
- Apply rechecks all versions and policy.
- Reads fail closed unless the persisted synthetic policy is the one expected authoritative version and rule snapshot.
- Approval and apply compare the immutable plan row and every action row again inside the D1 mutation guard.
- Any material change invalidates prior approval.
- Apply uses a unique idempotency key.
- Apply is atomic.
- Duplicate execution returns `DUPLICATE_EXECUTION`, never a second mutation.
- Staging has no client idempotency key because the frozen tool contract does not declare one; each stage call creates a new reviewable proposal.
- Reset is an ordinary-page-only demo control and returns the reset state idempotently for the same key.

## WebMCP registration

- Register tools only when the authenticated workspace is ready.
- Register with an `AbortController` and abort it on component unmount or page transition so the browser removes the tools.
- Use clear titles and descriptions.
- Keep schemas strict with `additionalProperties: false`.
- Update ordinary page state from the same server response.
- Log every invocation.
- Support abort signals.
- Do not use `exposedTo` unless there is a verified cross-origin requirement.
- Send `Permissions-Policy: tools=(self)` and keep tool access same-origin.

## Normal-page fallback

The ordinary page must provide:

- Order summary
- Item options
- A structured form for the same intents
- Stage button
- Plan review
- Approve/reject
- Apply button for manual fallback
- Status and audit timeline
- WebMCP availability explanation

The WebMCP tools and ordinary buttons call the same server services.

## Synthetic mode

The current challenge build uses deterministic synthetic data and simulated effects.

A future Shopify development-store mode may use:

- Customer Account API for authenticated order and return eligibility.
- Official return-request capabilities.
- Admin GraphQL API only with authorized app credentials and required scopes.
- A request-only challenge proof that explicitly excludes `returnProcess`, refunds, payments, fulfillment release, and carrier operations. Any post-challenge processing design must use then-current official APIs under a separate owner and production-safety review.

Real integration must remain isolated behind an explicit environment and owner gate.

The `shopify-live-proof` branch currently contains no Shopify adapter or external-effect code. Read-only discovery found a Trial shop with `partnerDevelopment = false`, so development-store Gate A stopped work before product-code changes. The proposed adapter boundary and exact resume condition are documented in [TEN_X_PLAN.md](TEN_X_PLAN.md), [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md), [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md), and [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md).

## Error model

Every server and tool error returns:

```text
code
message
resourceId
currentVersion
requiredAction
retryable
```

No internal stack traces, secrets, or raw customer data.

External versions are strings such as `order-v1` and `plan-v1`; D1 stores positive integers. Apply idempotency keys are 8–128 safe characters. Public error codes use uppercase snake case consistently.

## Testing

### Unit

- Money calculations
- Eligibility
- Conditional exchange fallback
- Fees
- Deadlines
- Policy rules
- Plan diff
- Plan expiry
- Idempotency
- Stale versions

### Integration

- Workspace isolation
- Seed/reset
- Tool read paths
- Stage
- Approval attribution
- Rejection
- Apply
- Duplicate apply
- Stale order
- Stale plan
- Atomic rollback
- Audit sequence
- Historical-to-current migration compatibility

### Browser

- Tool discovery
- Correct tool selection
- Correct ordering
- Page synchronization
- Approval boundary
- Accessible review
- Ordinary fallback
- Unsupported WebMCP state
- Keyboard, 200% equivalent reflow, reduced motion, and axe accessibility checks
