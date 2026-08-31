# Demo Script

Target: 2:30–2:50. Never exceed 3:00.

Scope: this script demonstrates the authenticated returns-and-exchanges experience with a verified read-only Shopify development-store source and simulated local effects. The 2026-08-30 Shopify proof uses the fictional test order `AAM-2048` in `AAM Returns Test` (a Basic development store with `shop.plan.partnerDevelopment = true`). It must not be narrated as a real refund, exchange fulfillment, return label, or merchant mutation. Shopify Levels 3–4 remain intentionally unattempted.

Keep this boundary visible throughout: `Shopify reads · local simulated apply · no production · no real customer · no returnProcess`.

## 0:00–0:15 — Show the problem and the product working

Open directly on the fictional authenticated order.

Narration:

> “Returning one item is easy. Returning one, exchanging another only if it is free, and keeping a third can mean several screens, policies, and decisions. Accessible Action Mode lets the shopper state the outcome once while the store remains authoritative.”

Show the shopper request already entered:

> “Return the jacket. Exchange the shoes for size 9 only if it is free; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.”

## 0:15–0:40 — WebMCP reads authoritative state

Show ChatGPT in the in-app browser calling:

```text
get_order
get_return_exchange_options
```

Narration:

> “The agent does not scrape buttons or invent store policy. The active page exposes structured WebMCP tools using the shopper's current authenticated order. For this proof, order and eligibility reads come from the fictional AAM Returns Test development store.”

Point out:

- Three items
- Fictional test order `AAM-2048`
- Current order version
- Size 9 availability
- $0 exchange difference
- Free drop-off
- Masked refund destination

The verified read-only Shopify calls are `returnableFulfillments` and `returnCalculate`. No return, refund, label, or fulfillment record is created.

## 0:40–1:15 — Stage one conditional plan

Call:

```text
stage_resolution_plan
```

The ordinary page displays:

```text
Jacket → $74 refund
Shoes → size 9 even exchange
Coffee maker → keep
Free QR drop-off
Total refund → $74
Additional cost → $0
NOT SUBMITTED
```

Narration:

> “The agent translates the shopper's conditions into a proposal. Deterministic store rules calculate the outcomes and money. Staging changes only the local review state; it does not change the Shopify order or any merchant system.”

## 1:15–1:40 — Accessible human review

Navigate the plan by keyboard.

Narration:

> “The same plan is available on the ordinary page with keyboard navigation, plain language, visible focus, and screen-reader labels. WebMCP adds a task-level pathway; it does not replace normal accessibility.”

Choose **Approve exact plan** on the page.

Narration:

> “There is no approval tool. The signed-in shopper approves the exact plan here.”

## 1:40–2:15 — Apply safely

Ask ChatGPT to call:

```text
get_resolution_plan
apply_approved_resolution
```

Show success:

```text
Simulated return recorded
Simulated $74 refund pending
Simulated size 9 exchange reservation
Simulated free QR drop-off ready
```

Narration:

> “Before applying, the site rechecks approval, policy, order version, plan version, expiry, and idempotency. The resulting effect is simulated in the isolated local workspace; the Shopify source remains read-only.”

Repeat apply.

Show:

```text
DUPLICATE_EXECUTION
No second simulated effect was created
```

## 2:15–2:35 — Why WebMCP matters

Show the action ledger:

```text
READ  get_order
READ  get_return_exchange_options
STAGE stage_resolution_plan
WAIT  page approval
READ  get_resolution_plan
APPLY apply_approved_resolution
REJECT duplicate apply
```

Narration:

> “Without WebMCP, an agent must infer the meaning of each interface. Here, the page exposes exactly five explicit actions, the page and agent share state, and the shopper stays in control. Shopify supplies authoritative reads; the demo deliberately stops before any live return-processing path.”

## 2:35–2:50 — Close

> “Returns are only the first Action Mode. The larger goal is a web where people can state the task they need, see one exact plan, and approve only when it is right.”

End on:

```text
Accessible Action Mode
Say what you need.
Review one clear plan.
Approve when ready.
```

Keep an on-screen footer visible: `Synthetic merchant · Simulated effects · No real refund or fulfillment`.
