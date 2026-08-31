# Decision Log

## 2026-08-27 — Pivot from Intake Rescue

### Decision

Build **Accessible Action Mode — Returns & Exchanges** as the challenge submission. Preserve Intake Rescue untouched.

### Why

The clinic recovery prototype was technically strong but depended on production integrations for real usefulness and overlapped with existing healthcare automation products.

Research identified a stronger combination:

- Accessible Action Mode offers a WebMCP-native way to reduce widget-level interaction.
- Returns and exchanges offer a common problem, lower regulatory risk, and a plausible commerce-platform distribution path.
- Existing Intake Rescue infrastructure can be reused without making architecture the product.

## 2026-08-27 — Returns and exchanges are the first Action Mode

### Decision

Do not build a generic accessibility platform.

### Reason

A broad platform would be difficult to explain, validate, and finish. One concrete authenticated task provides a credible product and demo.

## 2026-08-27 — Conditional multi-item scenario

### Decision

The hero journey uses three items with different outcomes and a cost-dependent exchange fallback.

### Reason

A one-item return does not make the agent or WebMCP sufficiently necessary. The multi-item conditional request creates a visible advantage over a conventional step-by-step form.

## 2026-08-27 — Website remains authoritative

### Decision

The agent does not calculate eligibility, inventory, fees, or refund values from prose.

### Reason

The active merchant website owns policy and state. WebMCP lets it expose those rules directly.

## 2026-08-27 — No approval tool

### Decision

Approval occurs only on the ordinary authenticated page.

### Reason

The agent may prepare and explain; it may not create its own authority.

## 2026-08-27 — Keep normal accessibility

### Decision

The product must work without an agent.

### Reason

WebMCP is an additional interaction mode, not a substitute for an accessible site.

## 2026-08-27 — Shopify is the real-world path, not the critical-path dependency

### Decision

Use synthetic data for the reliable public demo. Attempt an authorized Shopify development-store path after the vertical slice works.

### Reason

The challenge entry must remain testable even when credentials or platform configuration are unavailable. The post-hackathon path must still be concrete.

## 2026-08-28 — Freeze the external workflow contract

### Decision

Use string versions (`order-v1`, `plan-v1`) at the HTTP and WebMCP boundary, positive integers in D1, idempotency keys of 8–128 safe characters, and uppercase public error codes.

### Reason

This reconciles the tool contract with storage-friendly optimistic concurrency and gives tests one stable, human-readable external contract.

## 2026-08-28 — Staging has no client idempotency key

### Decision

Keep `stage_resolution_plan` exactly as specified, without adding an undeclared idempotency key. Each valid stage call creates a new reviewable proposal. The ordinary page shows the newest plan, and only one unchanged, approved plan can be applied.

### Reason

The source contract has no stage key. Adding one would silently change the five-tool interface. Exactly-once behavior is mandatory at consequential apply, where a required idempotency key and unique execution ledger enforce it.

## 2026-08-28 — One deterministic free-method default

### Decision

If `preferredReturnMethod` is omitted, staging uses `any_free_method`, selecting the free QR drop-off when available. A blocked item may be recorded in a staged proposal for explanation, but a plan with blocked items cannot be approved or applied.

### Reason

This preserves a useful review artifact while keeping policy failures visible and fail-closed.

## 2026-08-28 — Duplicate apply is a visible rejection

### Decision

Both a repeated idempotency key and a different key against an already applied plan return `DUPLICATE_EXECUTION`. Neither path returns success or creates a second effect.

### Reason

The visible rejection is easier to audit and matches the evaluation journey while retaining exactly-once semantics.

## 2026-08-28 — Historical migrations remain upgrade-safe

### Decision

Retain migrations `0000`–`0003` as immutable Intake Rescue history. Migration `0004` only adds the returns domain and uses `resolution_audit_events` because the historical schema already owns `audit_events`. Runtime services read and write only the new domain tables.

### Reason

Rewriting already-applied migrations can corrupt existing D1 journals. A fresh-migration test inserts a legacy sentinel, applies the new migration, and executes the complete returns workflow to prove compatibility.

## 2026-08-28 — Reset is page-only and same-key idempotent

### Decision

The synthetic reset and stale-state controls are ordinary-page operations protected by the same-origin page marker. Repeating the same reset key returns the reset state without a second reset event.

### Reason

Demo controls must not enlarge agent authority, and retrying a lost reset response should be safe.

## 2026-08-28 — Fail closed on policy and plan-content drift

### Decision

All workspace/options/plan reads require the one expected persisted synthetic policy snapshot. Approval and apply recalculate the plan, then their atomic D1 guards compare the immutable plan row and every action row as compact JSON values before committing. Demo idempotency keys are namespaced by operation, and unknown persisted item states fail with `DATA_INTEGRITY_ERROR`.

### Reason

A plan shown to the shopper must be the exact plan later approved and applied. Policy rows, non-action item versions, plan contents, or action contents changing between validation and commit must fail closed with no partial effect.

## 2026-08-28 — Private proof precedes public submission work

### Decision

Keep the repository and Site private during implementation. License choice, public visibility, real Shopify credentials or effects, video publication, and Devpost submission remain separate owner gates.

### Reason

The final challenge requirements do not grant authority to publish unfinished work or enable consequential integrations.

## 2026-08-28 — Stop Shopify work at the development-store gate

### Decision

Treat `shop.plan.partnerDevelopment` as the authoritative live safety signal. The connected shop returned `false` with plan `Trial`, so perform read-only discovery only, create no Shopify fixture, and add no adapter or external-effect code.

### Reason

An empty Trial shop is not proof of a development/test environment. The completed synthetic release must remain the only verified workflow until the connector is re-authorized to a Dev store and the same live field returns `true`.

## 2026-08-30 — Shopify development-store proof resumes at Level 2

### Decision

Use the re-authorized AAM Returns Test store (`aam-returns-test.myshopify.com`, Basic, `shop.plan.partnerDevelopment = true`) for private Shopify proof while retaining synthetic mode as the default. The verified fictional `AAM-2048` order is test-only, paid, fulfilled, and contains exactly three items.

### Evidence and boundary

Read-only `returnableFulfillments` and `returnCalculate` established the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep outcome. This achieves Shopify Levels 1–2. Levels 3–4 were not attempted. `returnProcess` was never used, and no live return, refund, label, or fulfillment mutation occurred.

The dual-source implementation is complete, locally verified, and deployed owner-only from `shopify-live-proof`. The CLI helper app has read-only scopes only; client-credential runtime authorization is a separate path from connector authorization. This decision does not authorize a Shopify write.

## 2026-08-31 — Minimize public-release identity and payment surfaces

### Decision

Use the generic fixture label `Original payment method (synthetic, masked)` instead of a card brand or last four digits. Do not retain the platform email or full-name headers in the application principal, return the authenticated platform actor ID in the browser workspace snapshot, or expose any prefix of another actor identifier. Use bounded shopper labels in public output. Keep audit output generalized, omit unnecessary internal deployment and fictional-order identifiers from public evidence, restrict the reproducible capture script to loopback URLs, and keep generated capture output out of version control.

### Reason

None of those values are needed for the five-tool contract or the shopper's review. Removing them makes the public challenge build easier to audit and prevents fictional payment details, platform identifiers, or a misdirected capture run from being mistaken for production data or authority.

## Rejected directions

- Intake Rescue unchanged
- Generic WebMCP safety framework
- Generic agent-readiness auditor
- Government benefits navigator
- Financial dispute agent
- Patient-portal assistant
- Student-aid agent
- Broad small-business exception desk
- Broad Accessible Action Mode platform
