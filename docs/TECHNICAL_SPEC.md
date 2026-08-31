# Technical Specification

## Architecture goal

Use the proven workflow and safety boundaries without preserving the Intake Rescue healthcare domain model. The commerce provider is a read boundary; the application owns the review plan, page approval, audit trail, and simulated execution.

```text
ChatGPT browser agent
        ↓ WebMCP (exactly five vendor-neutral tools)
Page-registered tools
        ↓
Server workflow services
        ↓
Commerce source read boundary
  ┌───────────────┴────────────────┐
  │                                │
Synthetic source       Shopify development source
                         Admin GraphQL read-only
  └───────────────┬────────────────┘
                  ↓
      D1 source snapshot + workflow state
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
- Server-only commerce source adapters with an explicit synthetic default.

## Domain model

### `shopper_workspaces`

```text
workspace_id
authenticated_user_id
created_at
updated_at
```

The logical workspace identity is source-specific: synthetic mode uses the authenticated principal, while Shopify development mode uses `shopify_development:<authenticated principal>`. The legacy table remains migration-compatible; source ownership is enforced by this identity and the source snapshot below.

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

### `commerce_source_snapshots`

```text
workspace_id
source_mode
source_label
provider_order_id
provider_order_name
provider_revision
policy_version
order_json
options_json
fixture_verified
deadline_known
synced_at
```

Shopify reads are normalized into a source-specific D1 snapshot before workflow services use them for subsequent reads and version guards. The snapshot contains only the minimum normalized order/options data, provider identifiers, revision, policy, fixture, and deadline-availability metadata. It never contains client credentials, access tokens, addresses, phone numbers, or unmasked payment data. Synthetic mode uses the same repository boundary and remains the default fallback.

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

The frozen page surface is exactly these five tools and no approval/rejection tool:

```text
get_order
get_return_exchange_options
stage_resolution_plan
get_resolution_plan
apply_approved_resolution
```

The first, second, and fourth tools are read-only. Staging records a reviewable proposal only. Applying is a state-changing application operation, but remains local and `simulated_only`, including when the source is Shopify. The page's ordinary Approve and Reject controls are the only approval boundary.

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

## Commerce-source boundary

`createCommerceSource()` selects synthetic data unless `AAM_COMMERCE_SOURCE=shopify_development` is explicitly set on the server. Shopify development mode accepts only these server-side settings:

```text
AAM_COMMERCE_SOURCE=shopify_development
SHOPIFY_SHOP=aam-returns-test[.myshopify.com]
SHOPIFY_CLIENT_ID=<server secret>
SHOPIFY_CLIENT_SECRET=<server secret>
SHOPIFY_ORDER_ID=gid://shopify/Order/<fictional_order_id>
```

The adapter normalizes the shop to `aam-returns-test.myshopify.com` and rejects another store or order. The allowlisted display name is `AAM-2048`; the accepted fictional fixture also has the fixed product SKUs `AAM-JACKET-MID-M`, `AAM-SHOE-STONE-085`, `AAM-SHOE-STONE-090`, and `AAM-COFFEE-BLACK`. Shopify client credentials are exchanged for a temporary Admin token on the server and are never exposed to the page, persisted in D1, or written to logs.

The adapter pins Admin GraphQL API version `2026-07` and performs only read operations: the allowlisted order, returnable fulfillments, product variants/inventory, and `returnCalculate`. It implements no provider mutation capability and does not call `returnProcess`. Shopify Admin does not provide a deadline through the fields used here, so `deadlineKnown=false` and the domain deadline is empty. The one free method, `Free QR drop-off (simulated demo)`, is an explicitly local demo policy value, not a Shopify-authored label or QR-generation call.

The Shopify source is read-only but not simulated; the application execution mode is `simulated_only`. Approval, rejection, plan state, D1 mutations, and exactly-once apply remain local application behavior in either source mode. No real refund, inventory reservation, return, label, fulfillment change, or merchant communication is possible through this build.

## Synthetic and Shopify development modes

Synthetic mode remains the deterministic default and safe fallback. It supplies the same AAM-2048-shaped order, policy, plan, approval, audit, and simulated execution services used by the ordinary page and tests.

Shopify development mode is the completed Levels 1–2 read path for the verified development store. It supplies the authoritative Shopify Admin GraphQL order, returnable-fulfillment eligibility, replacement availability, and read-only calculation data, then enters the same local plan/approval/execution boundary. The current Shopify calculation proof is the conditional AAM-2048 plan: jacket refund `$74.00`, shoes size-9 exchange at `$0.00` additional cost, coffee maker kept, and `$74.00` net refund. It creates no provider return or refund.

The historical Trial-shop Gate A failure (`partnerDevelopment = false`) remains recorded in [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md), [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md), and [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md). It is historical evidence for the earlier store and does not override the current allowlisted development store. Any future provider write design would require then-current official APIs, scopes, protected-data review, and a separate owner safety gate; it is not part of this implementation.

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
- Shopify source isolation and sanitized snapshot persistence
- Shopify read-only order, returnability, variant, and calculation adapter
- Provider mutation absence, including no `returnProcess` path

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
