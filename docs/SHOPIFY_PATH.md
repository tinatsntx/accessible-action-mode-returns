# Shopify Product Path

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

1. Create or use an authorized Shopify Partner development store.
2. Enable customer accounts as required.
3. Create a fulfilled test order.
4. Use official APIs only.
5. Begin with read-only order and eligibility.
6. Keep protected-customer-data requirements in scope.
7. Add return-request mutation only after owner authorization.
8. Do not process refunds or final merchant financial operations during the challenge.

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
App requests the return through official Shopify APIs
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
