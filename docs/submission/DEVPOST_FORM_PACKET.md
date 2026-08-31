# Devpost Form Packet

Draft prepared for the WebMCP Challenge. Nothing has been submitted. The corrected demo is saved privately in YouTube draft `SdPH6nQEkvc`; it is not a public submission link. Values marked `OWNER CHOICE` or `PENDING` must be completed or verified by the owner before the final submission.

## Project identity

### Title

Accessible Action Mode — Returns & Exchanges

### Tagline / one-line summary

A shopper-controlled WebMCP workflow for conditional multi-item returns and exchanges.

### Long description

Returning one item is usually straightforward. A request such as “refund the jacket, exchange the shoes for size 9 only if the exchange is free, keep the coffee maker, and use a free drop-off” crosses several decisions: item eligibility, delivery state, replacement inventory, exchange price, fees, refund destination, and the shopper’s final authority to submit.

Accessible Action Mode — Returns & Exchanges lets a shopper state that outcome once. The merchant page remains authoritative about the order and policy. A compatible browser agent uses five explicit WebMCP tools to read the current order, read return and exchange options, stage one exact resolution plan, read the same plan the shopper sees, and apply it only after the shopper approves it on the ordinary page.

The deterministic fictional fixture is order `AAM-2048`: a $74.00 Midnight Field Jacket refund, a free exchange of Stone Running Shoes from size 8.5 to size 9, and a Matte Countertop Coffee Maker kept. The plan selects free QR drop-off, refunds $74.00, and adds $0.00. The page displays the exact item outcomes, money, method, approval state, and safety status in plain language. The agent can explain and prepare the work, but it cannot approve the plan; the shopper uses the ordinary accessible page to approve or reject it.

WebMCP is load-bearing because the agent receives explicit merchant-intended action contracts, constrained inputs, current state, and side-effect boundaries instead of guessing from page widgets. The five tools are `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`. There is deliberately no agent-facing approval or rejection tool. Apply rechecks authorization, approval, policy, order and plan versions, expiry, and idempotency. Duplicate, stale, expired, rejected, or changed plans fail without a second simulated effect.

The public challenge build uses fictional data and an isolated local D1 simulation. Shopify development-store evidence is read-only Level 1–2 proof; no real return, refund, payment, fulfillment, inventory, shipping-label, merchant-contact, or production Shopify mutation occurs. The ordinary page remains keyboard-accessible and usable when WebMCP is unavailable.

## Required Devpost custom fields

Use the field IDs below to avoid confusing these answers with the historical Intake Rescue submission. Do not guess the owner-specific values.

### 28249 — Submitter Type

`OWNER CHOICE — Individual, Team of Individuals, or Organization.`

### 28250 — Country

`OWNER CHOICE — select the country or countries of residence exactly as shown in the Devpost form.`

### 28252 — App Status

Select `New` (or the exact current Devpost option with the same meaning). This is a separate returns-and-exchanges project created during the challenge period; entrant-owned WebMCP safety/shared-state infrastructure is disclosed under Provenance in the main draft.

### 28254 — Live URL

`PENDING OWNER PUBLICATION AND CLEAN-SESSION VERIFICATION: [PUBLIC SITE URL NOT YET CLEARED]`

The current owner-only deployment is recorded in the release audit, but it must not be represented as judge-accessible until the owner approves the Site access change and the final browser smoke passes.

### 28256 — Public repository

`PENDING OWNER LICENSE AND PUBLIC-VISIBILITY APPROVAL: [CLEAN PUBLIC SNAPSHOT REPOSITORY URL NOT YET SELECTED]`

The private development repository is not the publication target; assemble and scan a clean public snapshot after the owner selects an open-source license and approves visibility.

### 28257 — Tested agents / clients

`ChatGPT in-app browser (primary target); Chrome 149+ with WebMCP enabled (secondary target).`

Add the final clean-session result after it is recorded. Do not claim a client passed if the corresponding smoke test has not been run.

### 28258 — AI tools

`ChatGPT as the browser-agent client; Codex as the development assistant for specification, implementation, tests, accessibility checks, and deployment preparation.`

### 28259 — Learning level

`OWNER CHOICE — None, Moderate, or Significant.`

### 28260 — Career value of AI

`OWNER CHOICE — Yes or No.`

## Optional form fields

- Organization: `OWNER CHOICE — leave blank unless an applicable organization should be credited.`
- Existing project / update: `New project; no prior Devpost project update.`
- Testing credentials: `No shared credentials. Use the final synthetic-demo access instructions only after the public Site and clean-session path are verified; never use real merchant or customer credentials.`

## Testing instructions for Devpost

Use the final Live URL in ChatGPT's in-app browser, or in Chrome 149+ with WebMCP enabled. If the site requests authentication, use the minimum synthetic-demo access path supplied by the owner; do not use real Shopify, merchant, or customer credentials.

1. Load the authenticated synthetic workspace for order `AAM-2048` and confirm that exactly five tools are exposed: `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`.
2. Request: “Return the jacket. Exchange the shoes for size 9 only if it is free; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.”
3. Invoke `get_order`, `get_return_exchange_options`, and `stage_resolution_plan` in that order.
4. Confirm that the page and tool output agree: jacket refund `$74.00`, size-9 shoe exchange at `$0.00`, coffee-maker keep, free QR drop-off, `$74.00` total refund, `$0.00` additional cost, and **NOT SUBMITTED**.
5. Invoke `apply_approved_resolution` before page approval and confirm `APPROVAL_REQUIRED` (or the final frozen equivalent error code).
6. Approve the exact plan using the ordinary page control. Confirm the page records the actor, timestamp, and plan/version attribution.
7. Invoke `get_resolution_plan`, then `apply_approved_resolution`. Confirm exactly one local simulated execution.
8. Repeat apply with the same or a different idempotency key. Confirm a visible duplicate rejection and no second simulated execution, refund, or exchange.
9. Use the page-only reset control before another run. If WebMCP is unavailable, use the ordinary structured form, review, approve/reject, and simulated-apply controls; the page must remain usable and explain that the agent-enhanced pathway is unavailable.

## Media and links

### Thumbnail

- Repository copy for upload/reference: `public/og.png`
- Local source asset: retained outside the repository for owner use.
- The image is a text-free, synthetic product still life; confirm Devpost's current image requirements before upload.

### Demo video

- Public YouTube URL: `PENDING — corrected private draft SdPH6nQEkvc has title, thumbnail, captions, audience setting, and checks complete; publish it and verify logged-out playback.`
- Local narrated master: retained outside the repository for owner review and recovery.
- Narration source: `docs/submission/DEMO_NARRATION.txt`
- Corrected duration: 2:48, with audio; it serves as both the explainer and working WebMCP demonstration.

### Screenshots

1. `docs/submission/screenshots/01-order-workspace.png` — authenticated synthetic order and five-step workflow.
2. `docs/submission/screenshots/02-staged-not-submitted.png` — exact item outcomes, fees, and **NOT SUBMITTED** state.
3. `docs/submission/screenshots/03-approval-required.png` — apply blocked before ordinary-page approval.
4. `docs/submission/screenshots/05-applied-once.png` — approved plan applied once in the local simulation.
5. `docs/submission/screenshots/06-duplicate-blocked.png` — repeat apply rejected without a second effect.

## Exact unresolved public URLs

Keep these unresolved until the owner gates are satisfied; do not replace `PENDING` with an implied success.

- Live demo final value: `PENDING — public Site URL not yet cleared` (current deployment is owner-only until approved).
- Public repository final value: `PENDING — clean public snapshot repository URL not yet selected` (visibility and license approval pending).
- YouTube demo final value: `PENDING — corrected private draft SdPH6nQEkvc uploaded; public publication and logged-out verification remain required.`

## Owner completion checklist

- [ ] Complete owner-choice fields 28249, 28250, 28259, and 28260 accurately.
- [ ] Select an open-source license and approve public repository visibility.
- [ ] Approve judge-accessible Site access and verify a clean browser session.
- [ ] Publish the under-three-minute narrated video on YouTube after final action-time confirmation and verify logged-out playback.
- [ ] Replace the three public-link placeholders with verified URLs.
- [ ] Create/finalize the Devpost project and obtain explicit final-submit confirmation before submitting.
