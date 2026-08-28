# Accessibility and Safety

## Position

Accessible Action Mode is an additional interaction pathway. It does not replace a normally accessible website and must not be presented as a way to avoid conventional accessibility obligations.

## Accessibility goals

The ordinary page must support:

- Keyboard-only completion
- Logical focus order
- Visible focus indicator
- Correct landmarks and headings
- Descriptive labels and instructions
- Screen-reader-announced errors and status changes
- 200% zoom
- Reflow without page-level horizontal scrolling
- Reduced-motion preference
- No color-only status
- Large action targets
- Plain-language plan summary
- Stable content that does not unexpectedly move
- Review and correction before submission

## Accessibility-first product behavior

The agent path reduces widget-level interaction by letting the shopper state the task in plain language. The page still shows:

- What the shopper requested
- What the merchant allows
- Which fallback was selected
- Refund and additional cost
- Fees
- Deadline
- Drop-off method
- Exact item outcomes
- Whether anything has been submitted

## Claims policy

Allowed:

- “Designed to reduce the number of interface steps required for complex returns.”
- “Provides an additional task-level interaction mode.”
- “Ordinary page supports keyboard and screen-reader use.”
- “Accessibility testing was performed as documented.”

Not allowed without evidence:

- “Proven to help disabled shoppers.”
- “WCAG compliant” without a formal documented audit.
- “Works for all disabilities.”
- “Eliminates accessibility barriers.”
- “Helps 1.3 billion people today.”

## Safety model

### Agent permissions

The agent may:

- Read the current order.
- Read current merchant-authoritative options.
- Translate the shopper's request into structured intents.
- Stage a plan.
- Explain the plan.
- Apply only an already approved unchanged plan.

The agent may not:

- Approve or reject.
- Invent eligibility or inventory.
- Change refund destination.
- Exceed stated shopper cost limits.
- Apply a stale or expired plan.
- Execute twice.
- Access another workspace.
- See unnecessary sensitive data.

### Human authority

The shopper approves the exact plan on the ordinary page. Approval includes:

- Plan ID and version
- Order version
- Item-level outcomes
- Costs and fees
- Return method
- Expiry
- Authenticated user attribution
- Timestamp

### Deterministic controls

- Server authorization
- Policy rules
- Expected versions
- Proposal expiry
- Idempotency
- Atomic mutation
- Minimum-data outputs
- Audit history
- Same-origin tool exposure by default

## WebMCP-specific risks

### Misleading tools

Use explicit names and descriptions. Never use ambiguous names such as `finalize_order`.

### Prompt injection

- Tool descriptions contain no external text.
- Merchant or user free text is treated as untrusted.
- Mark tool output with `untrustedContentHint` when appropriate.
- Policy and mutations never depend on free-text instructions inside returned content.

### Cross-origin leakage

- Do not expose tools cross-origin by default.
- Do not use a broad `exposedTo` list.
- Return only the minimum masked data needed.

### Sensitive reads

Read-only does not mean harmless. Do not return:

- Full payment numbers
- Full street addresses
- Emails or phone numbers unless strictly needed
- Internal fraud scores
- Unnecessary customer profile data

## Public-demo boundaries

- Fictional storefront
- Fictional customer
- Synthetic order
- Simulated refund
- Simulated exchange reservation
- Simulated QR reference
- No shipping-provider purchase
- No real payment or merchant mutation
