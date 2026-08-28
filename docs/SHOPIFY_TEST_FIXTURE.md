# Shopify test fixture

Status: **BLOCKED — no fixture was created**.

The connected shop reports plan `Trial` and `shop.plan.partnerDevelopment = false`. It is not an unambiguously safe development/test store, so no product, variant, customer, order, fulfillment, inventory, return, or exchange write was attempted.

## Current fixture evidence

- Safe Shopify GIDs: none.
- Products created: none.
- Customers created: none.
- Orders created: none.
- Fulfillments created: none.
- Returns or exchanges created: none.
- Existing counts inspected: zero products, customers, orders, and test orders.

## Planned fictional fixture

Once a verified Dev store is connected:

| Product | Variant | Price | SKU |
| --- | --- | ---: | --- |
| Midnight Field Jacket | Midnight / Medium | `$74.00` | `AAM-JACKET-MID-M` |
| Stone Running Shoes | Stone / Size 8.5 | `$96.00` | `AAM-SHOE-STONE-085` |
| Stone Running Shoes | Stone / Size 9 | `$96.00` | `AAM-SHOE-STONE-090` |
| Matte Countertop Coffee Maker | Matte Black | `$119.00` | `AAM-COFFEE-BLACK` |

The planned order contains one of each product, with the shoes initially in size 8.5. It must be a fulfilled test order using only a test payment path. Any customer identity must be obviously fictional and use no real phone, home address, or payment instrument.

Size 9 must have test inventory, the even-exchange difference must be `$0.00`, and a no-cost return method must be represented where the official development-store surface supports it. The coffee maker remains a no-action item in the hero request.

## One-time owner setup

1. In Shopify's Dev Dashboard, create or select a store whose type is **Dev**.
2. Connect and authorize the Shopify connector to that store.
3. Ask Codex to continue this handoff.
4. Codex will first verify `shop.plan.partnerDevelopment === true` and repeat the minimum count/scope checks.

No production or ambiguous shop will be used.
