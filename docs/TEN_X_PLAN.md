# Shopify 10x credibility plan

Status: **Levels 1–2 achieved against the verified development store** on 2026-08-30. Levels 3–4 remain not attempted.

The current evidence is the AAM Returns Test store (`aam-returns-test.myshopify.com`), Basic plan, with `shop.plan.partnerDevelopment = true`. Its fictional `AAM-2048` order is test-only, paid, fulfilled, and contains exactly three items. Read-only `returnableFulfillments` and `returnCalculate` produced the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep result. No live return, refund, label, or fulfillment mutation occurred, and `returnProcess` was never used.

The private dual-source implementation is complete and locally verified on `shopify-live-proof`. The CLI helper app has read-only scopes only; client-credential runtime authorization is a separate path from connector authorization. Private Site deployment remains pending in this record.

## Historical safety-gate record — 2026-08-28

The verified synthetic workflow remains the submission-safe product. The connected Shopify shop reports plan `Trial` and `shop.plan.partnerDevelopment = false`, so it is not an unambiguously safe development store. No fixture, adapter, Shopify write, deployment, or public-release action was performed.

## Goal

Prove that the same five vendor-neutral WebMCP tools can use authoritative Shopify development-store state while preserving the current human-control and exactly-once guarantees:

```text
fulfilled development-store order
→ authoritative eligibility and quote
→ one conditional plan
→ ordinary-page approval
→ request-only test operation, if safely supported
```

The public contract stays exactly:

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

No approval, rejection, reset, Shopify-specific, payment, refund, fulfillment, or label tool will be added.

## Protected baseline

- Verified baseline commit: `1b3665d53c5f2360eb390ef7809f80ab69949a4b`.
- Annotated fallback tag: `submission-safe-1b3665d`.
- Fallback branch: `submission-safe`.
- Working branch: `shopify-live-proof`.
- Existing private Site remains unchanged until a Shopify branch independently passes its gates.

## Implemented boundary

With the verified development store connected, the implemented boundary is:

```ts
interface CommerceSource {
  getOrder(input: GetOrderInput): Promise<OrderSnapshot>;
  getReturnExchangeOptions(
    input: GetReturnExchangeOptionsInput,
  ): Promise<ReturnExchangeOptions>;
  requestApprovedResolution?(
    input: RequestApprovedResolutionInput,
  ): Promise<ResolutionRequestResult>;
}
```

Two explicit modes are represented in the implementation:

- `synthetic`: default and judge-safe.
- `shopify_development`: private configuration only, allowed only after the runtime re-verifies a development-store identity.

No Shopify credential may reach browser JavaScript or D1. Connector credentials are not runtime credentials. A deployed integration needs its own official authorization path.

## Resume gates

### Gate A — authoritative read

1. Create or select a Shopify **Dev** store.
2. Reconnect and re-authorize the Shopify connector to that store.
3. Re-run the read-only safety query.
4. Require `shop.plan.partnerDevelopment === true` before any write.
5. Create a fictional fulfilled test order using test-only payment mechanisms.
6. Normalize it through `get_order` and prove page/tool parity.

Stop if any step is ambiguous.

### Gate B — eligibility and quote

Use current official APIs to retrieve fulfilled-item eligibility, expected refund, replacement inventory, and supported return data. Stage the exact jacket-refund, size-9-even-exchange, coffee-maker-keep plan. Preserve integer-minor-unit money and the existing version/expiry checks.

### Gate C — request-only write

Attempt only after Gate B is stable. Prefer the buyer-authenticated Customer Account API request path. If an Admin return record is required for an exchange proof, keep it development-store-only and stop before processing. `returnProcess`, refunds, payment capture, fulfillment release, inventory allocation changes, and carrier purchases remain forbidden.

## Remote-write design, if later authorized

Before any allowed test request:

1. Persist a local pending execution with a stable correlation key.
2. Revalidate store type, approval, versions, policy, expiry, and plan contents.
3. Make one request-only Shopify operation.
4. Persist the returned safe reference and remote status.
5. On an ambiguous response, query Shopify before retrying.
6. Report `remote_state_unknown` instead of claiming success when reconciliation is inconclusive.

## Planned adapter verification

No adapter tests were added while Gate A was closed. When work resumes, the minimum proof set is:

- one shared contract suite proving synthetic and Shopify sources normalize to the same order/options schema;
- development-store gating that makes zero network calls when configuration, store type, or buyer context is invalid;
- exact minor-unit money, currency, fulfilled-item, eligibility, deadline, variant, and inventory mapping;
- sensitive-field scrubbing for email, phone, address, payment fields, tokens, and raw provider errors;
- unchanged registration of exactly the existing five WebMCP tools in Shopify mode;
- local-only staging and an allowlist that excludes `returnProcess`, refund, payment, label, inventory-write, and fulfillment-release operations;
- external-version drift rejection before any remote request;
- one provider call for concurrent/repeated apply, plus query-before-retry reconciliation for ambiguous responses;
- an unreconciled timeout producing `remote_state_unknown` without a local success claim.

## Historical proof levels — 2026-08-28

| Level | Evidence | Current state |
| --- | --- | --- |
| 0 | Existing synthetic workflow | Verified |
| 1 | Real development-store order read | Blocked |
| 2 | Real eligibility, quote, and replacement inventory | Blocked |
| 3 | Customer-account requested return | Blocked |
| 4 | Unprocessed test exchange record | Blocked |

Current and historical discovery, fixture, and verification evidence are recorded in [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md), [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md), and [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md).

## Current proof levels — 2026-08-30

| Level | Evidence | Current state |
| --- | --- | --- |
| 0 | Existing synthetic workflow | Verified |
| 1 | Real development-store order read | Achieved |
| 2 | Real eligibility, quote, and replacement inventory | Achieved |
| 3 | Customer-account requested return | Not attempted |
| 4 | Unprocessed test exchange record | Not attempted |

The current evidence is recorded alongside the historical safety stop in [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md), [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md), and [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md).
