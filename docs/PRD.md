# Product Requirements Document

## Product summary

Accessible Action Mode — Returns & Exchanges is a customer-account web experience that lets a shopper use a compatible browser agent to understand and prepare a complex return or exchange through structured, page-provided WebMCP tools. The active commerce source remains authoritative for reads, and the shopper approves the exact plan on the ordinary page. The implementation supports a deterministic synthetic source by default and an explicitly selected, server-only Shopify development-store read source; execution remains local and simulated in both modes.

## Current implementation status

As of August 30, 2026, the authenticated synthetic flow and the Shopify development-store Levels 1–2 read path are implemented. The Shopify path is restricted to `aam-returns-test.myshopify.com` and the fictional `AAM-2048` order (`gid://shopify/Order/6127714500659`), uses the pinned Shopify Admin GraphQL `2026-07` API and server-only client-credentials settings, and reads the order, returnable fulfillments, replacement inventory, and `returnCalculate` result. It has no provider write path and never calls `returnProcess`. The ordinary application repository owns staging, page approval, and local simulated exactly-once apply; no Shopify refund, inventory reservation, label purchase, fulfillment change, or merchant contact occurs.

The Shopify source does not expose a merchant return deadline through the fields used by this build. The UI therefore marks the deadline as unknown and labels its free QR option `Free QR drop-off (simulated demo)` rather than presenting either as Shopify-authored policy. Synthetic mode remains the safe default and fallback. The private owner-only Site deployment is complete; CI, public release, and submission remain separate gates and are not claimed complete here. The earlier Trial-shop Gate A failure is retained as historical evidence in [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md) and [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md); it does not describe the current development store.

## Target user

Primary:

- A shopper with an authenticated order containing more than one item.
- A shopper who wants different outcomes for different items.
- A shopper who finds a multi-step return interface physically, cognitively, or linguistically burdensome.

Secondary:

- A merchant that wants fewer support contacts and correctly structured return requests.
- A commerce-platform developer adding page-native agent actions to customer accounts.

## Jobs to be done

### Shopper

- “Tell the store what I want once.”
- “Show me which parts are actually allowed.”
- “Explain fees, deadlines, inventory, refund destination, and drop-off.”
- “Let me review one plan before anything happens.”
- “Do not submit twice or use stale information.”

### Merchant

- “Apply only policy-valid actions.”
- “Keep the current order and inventory authoritative.”
- “Require customer approval.”
- “Prevent duplicate or stale requests.”
- “Record what the agent and shopper did.”

## Core journey

1. The shopper opens an authenticated order page.
2. The shopper gives the browser agent a conditional request.
3. The agent calls `get_order`.
4. The agent calls `get_return_exchange_options`.
5. The agent stages a plan with `stage_resolution_plan`.
6. The ordinary page displays the exact plan.
7. The agent may inspect it with `get_resolution_plan`.
8. The shopper approves or rejects on the page.
9. The agent calls `apply_approved_resolution`.
10. The system revalidates state and applies exactly once.
11. The page displays the completed synthetic return and exchange result.

## Functional requirements

### Order state

- One authenticated synthetic workspace per user.
- One deterministic order with three delivered items.
- Item IDs, order version, fulfillment state, price, quantity, return deadline, and existing return state.
- Masked payment destination only.

### Return and exchange options

- Item eligibility.
- Refund amount.
- Exchange variants and current availability.
- Additional amount due or refund difference.
- Return shipping or drop-off options.
- Fees.
- Deadline.
- Policy reason when blocked.

### Resolution plan

- Item-by-item requested intent.
- Chosen outcome.
- Fallback outcome.
- Total refund.
- Additional amount due.
- Drop-off method.
- Exact before/after diff.
- Expected order version.
- Plan version and expiry.
- Clear statement that no action has been submitted.

### Human approval

- Accessible approve and reject controls.
- Signed-in user attribution.
- Timestamp.
- Exact plan version.
- No approval WebMCP tool.
- Reapproval required after any material change.

### Safe application

- Approval required.
- Expected order and plan versions required.
- Policy re-evaluation required.
- Plan expiry enforced.
- Idempotency key required.
- Atomic commit.
- Duplicate rejection.
- Stale-state rejection.
- Clear structured errors.

### Commerce-source boundary

- Synthetic mode is the default when no source is explicitly selected.
- Shopify development mode is server-only and accepts only the verified store and `AAM-2048` fixture.
- Shopify Admin GraphQL is read-only for this build. Its access token is exchanged and retained only in server memory; credentials are never sent to the browser or stored in D1.
- Shopify order and options reads are persisted as source-specific, sanitized D1 snapshots for workspace isolation and optimistic-concurrency checks.
- `apply_approved_resolution` is always `simulated_only`, including in Shopify development mode.

### WebMCP surface

The page exposes exactly five vendor-neutral tools: `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`. There is no approval or rejection tool. Approval and rejection are ordinary-page actions, and a staged plan cannot be applied until the page records approval of that exact plan.

### Shared state

- Agent tool calls update the ordinary page.
- Page approval becomes visible to the agent on subsequent read/apply.
- Activity history includes reads, staging, approval, rejection, apply, duplicate rejection, stale rejection, and reset.

## Accessibility requirements

- Full keyboard use.
- Visible focus.
- Correct headings and landmarks.
- Programmatic labels.
- Plain-language plan summary.
- Screen-reader-announced state changes.
- No color-only information.
- 200% zoom without loss of function.
- Reduced-motion support.
- Large action targets.
- No agent-only feature.
- No claim of validated disability benefit until tested.

## Non-functional requirements

- Type-safe schemas.
- Deterministic money arithmetic.
- Stable synthetic seed.
- Fast logged-in demo load.
- Reliable ChatGPT in-app browser support.
- Chrome 149+ WebMCP support.
- No secrets in repository.
- No real external side effects.
- Public deployment available throughout judging.
- Public repository contains all required source and setup instructions.

The last two items are submission requirements, not current deployment or publication evidence.

## Out of scope

- Product search, cart, or checkout.
- Merchant dashboard.
- Multiple stores.
- Real payment capture.
- Real refund processing.
- Shipping-label purchase.
- Fraud detection.
- Customer-support chatbot.
- Analytics.
- Generic accessibility platform.
- Generic WebMCP framework.
- Full Shopify app-marketplace launch during the challenge.
- Real shopper records.
- Cross-merchant universal returns.

## Hackathon acceptance criteria

- All five tools are discoverable.
- Agent completes the intended call sequence for the demo prompt.
- Plan matches deterministic ground truth.
- Apply is blocked before approval.
- Approved apply succeeds once.
- Duplicate apply fails.
- Stale apply fails.
- Page and agent share state.
- Ordinary page works without agent.
- Accessibility checks pass.
- Public deployment, repository, video, and submission materials are complete.

These are submission acceptance criteria, not a statement that the owner-gated public-release items are complete. Current release status is tracked in [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md).
