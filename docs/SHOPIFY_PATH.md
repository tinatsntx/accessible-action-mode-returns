# Shopify Product Path

## Current gate status — 2026-08-30

**Gate A and Gate B passed for the verified development store.** The connector targets AAM Returns Test (`aam-returns-test.myshopify.com`), a Basic store with `shop.plan.partnerDevelopment = true`. Fictional order `AAM-2048` is test-only, paid, fulfilled, and has exactly three items. Read-only `returnableFulfillments` and `returnCalculate` established the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep result. Shopify Levels 1–2 are achieved.

Levels 3–4 were not attempted. `returnProcess` was never used, and no live return, refund, label, or fulfillment mutation occurred. The private dual-source implementation is complete and locally verified; the CLI helper app has read-only scopes only, and client-credential runtime authorization remains separate from connector authorization. Private deployment remains a separate gate.

## Historical gate status — 2026-08-28

**Gate A is blocked.** The connected shop reports plan `Trial` and `shop.plan.partnerDevelopment = false`. It is not an unambiguously safe development/test store. No Shopify write, live fixture, runtime integration, or Shopify-backed proof exists. The synthetic workflow remains the only verified path.

## Why Shopify is relevant

Shopify provides a credible distribution path because merchants already have:

- Authenticated customer accounts
- Orders and fulfillment state
- Return eligibility
- Return rules
- Refund calculations
- Exchanges
- Return requests
- Merchant review and processing

Shopify currently exposes WebMCP tools on supported storefronts for catalog, cart, checkout navigation, order-history navigation, and policy search. Returns and exchanges remain a useful extension opportunity.

## Official references

- Shopify WebMCP tools:
  https://shopify.dev/docs/api/web-mcp
- Apps in returns:
  https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps
- Self-serve returns with Customer Account API:
  https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-self-serve-returns
- Return management:
  https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-return-management
- Exchanges:
  https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/manage-exchanges
- Current return processing:
  https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/migrate-to-return-processing

## Challenge implementation

The challenge build may use a synthetic Shopify-compatible order so the full experience is:

- Reliable
- Publicly testable
- Free of real customer data
- Independent of credential availability
- Trademark-safe in the public video

## Development-store gate

After the synthetic flow works:

1. Create or select a Shopify **Dev** store in the current Dev Dashboard.
2. Reconnect and re-authorize the Shopify connector to that store.
3. Re-run read-only discovery and require `shop.plan.partnerDevelopment === true`.
4. Enable customer accounts as required.
5. Create a fulfilled fictional test order using test-only payment.
6. Use official APIs only and begin with read-only order and eligibility.
7. Keep protected-customer-data requirements in scope.
8. Add a request-only mutation only after its separate gate is met.
9. Do not call `returnProcess` or perform refunds, payments, fulfillment release, inventory allocation, labels, or carrier operations.

See [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md) and [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md) for current evidence and the retained historical blocker record.

## Product architecture after the hackathon

```text
Shopper opens merchant customer account
        ↓
Merchant page exposes return/exchange WebMCP tools
        ↓
Agent reads the live authenticated order
        ↓
Merchant rules produce authoritative options
        ↓
Agent stages shopper's preferred plan
        ↓
Shopper reviews and approves
        ↓
A future authorized adapter requests the return through official Shopify APIs
        ↓
Merchant processes physical return and financial outcome
```

## Six-month business path

1. Complete official Shopify app implementation.
2. Recruit 5 design-partner merchants.
3. Test on real customer-account return sessions.
4. Measure task completion, support contacts, errors, exchange retention, and accessibility outcomes.
5. Refine tools and ordinary UI.
6. Prepare app-marketplace distribution.
7. Add agent-journey monitoring and regression tests.

## Commercial positioning

Do not sell:

> “An AI that gives refunds.”

Sell:

> **An agent-ready, accessible return doorway that uses the merchant's own policy and order state, shows the shopper one exact plan, and submits only after approval.**

## Competitive boundary

The product does not replace Shopify's return system. It adds:

- Page-native WebMCP actions
- Conditional multi-item intent handling
- Accessible plan review
- Human approval
- Stale-state protection
- Exactly-once execution
- Agent-journey evaluations
