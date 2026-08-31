# Shopify test fixture

## Current fixture evidence — 2026-08-30

Status: **VERIFIED — Shopify Levels 1–2 achieved.**

| Field | Verified value |
| --- | --- |
| Store | AAM Returns Test |
| Store domain | `aam-returns-test.myshopify.com` |
| Plan | Basic |
| Development gate | `shop.plan.partnerDevelopment = true` |
| Order | Fictional `AAM-2048` |
| Order state | `test:true`, paid, fulfilled |
| Item count | Exactly 3 fictional items |

The fixture contains the planned midnight field jacket, stone running shoes initially in size 8.5, and matte-black countertop coffee maker. Read-only `returnableFulfillments` and `returnCalculate` proved the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep result. No live return, refund, label, or fulfillment mutation occurred; `returnProcess` was never used. Levels 3–4 were not attempted.

The CLI helper app has read-only scopes only. Client-credential runtime authorization is separate from connector authorization. The private dual-source implementation is complete and locally verified; this fixture record does not claim deployment until a deployed smoke passes.

## Historical fixture record — 2026-08-28

Status: **BLOCKED — no fixture was created**.

The connected shop reports plan `Trial` and `shop.plan.partnerDevelopment = false`. It is not an unambiguously safe development/test store, so no product, variant, customer, order, fulfillment, inventory, return, or exchange write was attempted.

## Historical negative fixture evidence — 2026-08-28

- Safe Shopify GIDs: none.
- Products created: none.
- Customers created: none.
- Orders created: none.
- Fulfillments created: none.
- Returns or exchanges created: none.
- Existing counts inspected: zero products, customers, orders, and test orders.

## Fixture specification

The verified fixture uses:

| Product | Variant | Price | SKU |
| --- | --- | ---: | --- |
| Midnight Field Jacket | Midnight / Medium | `$74.00` | `AAM-JACKET-MID-M` |
| Stone Running Shoes | Stone / Size 8.5 | `$96.00` | `AAM-SHOE-STONE-085` |
| Stone Running Shoes | Stone / Size 9 | `$96.00` | `AAM-SHOE-STONE-090` |
| Matte Countertop Coffee Maker | Matte Black | `$119.00` | `AAM-COFFEE-BLACK` |

The order contains one of each product, with the shoes initially in size 8.5. It is a fulfilled test order using only a test payment path. Any customer identity must be obviously fictional and use no real phone, home address, or payment instrument.

Size 9 has test inventory, the even-exchange difference is `$0.00`, and a no-cost return method is represented where the official development-store surface supports it. The coffee maker remains a no-action item in the hero request.

## Historical owner setup checklist — completed for current fixture on 2026-08-30

1. In Shopify's Dev Dashboard, create or select a store whose type is **Dev**.
2. Connect and authorize the Shopify connector to that store.
3. Ask Codex to continue this handoff.
4. Codex will first verify `shop.plan.partnerDevelopment === true` and repeat the minimum count/scope checks.

No production or ambiguous shop will be used.
