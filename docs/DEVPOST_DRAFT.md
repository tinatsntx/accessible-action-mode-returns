# Devpost draft notes

Status: internal working notes only. This is not the final submission and has not been published or submitted.

## Verified project description

Accessible Action Mode — Returns & Exchanges is an authenticated WebMCP experience for a conditional multi-item return task. It has a synthetic fallback plus a verified read-only Shopify development-store source. The page registers exactly five vendor-neutral tools. The browser agent reads authoritative order and policy state, stages one deterministic plan, and waits for the shopper to approve that exact plan on the ordinary accessible page. Apply is blocked before approval and protected against duplicate, stale, expired, rejected, policy-changed, item-changed, and tampered-plan execution.

The normal keyboard-accessible form remains usable without WebMCP. The verified Shopify proof is read-only: it uses the fictional `AAM-2048` test order to read returnable fulfillment lines and calculate the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep result. Staging and apply remain simulated inside an isolated local D1 workspace; there is no real refund, payment, fulfillment, inventory, label, carrier, or production Shopify operation.

## Shopify status

**Verified on 2026-08-30 — Shopify Levels 1–2, read-only.** The connector and private development-store path target `AAM Returns Test` (`aam-returns-test.myshopify.com`), a Basic store with `shop.plan.partnerDevelopment = true`. Its fictional, test-only, paid, fulfilled order `AAM-2048` contains the jacket, stone shoes, and coffee maker used by the hero scenario. Read-only `returnableFulfillments` and `returnCalculate` establish the `$74.00` jacket refund, size-9 shoe exchange with `$0.00` difference, and coffee-maker keep outcome. No live return, refund, label, fulfillment, or exchange record was created, and `returnProcess` was never used.

This draft does not claim a deployed Shopify runtime, CI result, public repository or Site, video publication, or Devpost submission. Levels 3–4 (requesting or processing a live return) remain owner-gated and were not attempted. See [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md) and [SHOPIFY_PATH.md](SHOPIFY_PATH.md) for the evidence record.

## Publication gates

Repository visibility, license selection, judge Site access, public YouTube video, final Devpost text, and submission require explicit owner approval. See [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md).
