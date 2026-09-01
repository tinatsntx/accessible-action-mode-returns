# Devpost Form Packet

Draft prepared for the WebMCP Challenge. Nothing has been submitted. The corrected demo is public at `https://www.youtube.com/watch?v=SdPH6nQEkvc` and was verified playable without authentication. Values marked `OWNER CHOICE` must be completed by the owner before the final submission.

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

`https://accessible-action-mode-returns.tinatsntx.chatgpt.site/`

The public page returned `200` anonymously; protected APIs returned `401` without supported platform identity. The authenticated in-app-browser smoke discovered exactly five live tools.

### 28256 — Public repository

`https://github.com/tinatsntx/accessible-action-mode-returns-public`

This is the approved clean Apache-2.0 public snapshot. The private development repository and its history remain private.

### 28257 — Tested agents / clients

`ChatGPT in-app browser (primary target); Chrome 149+ with WebMCP enabled (secondary target).`

The primary ChatGPT in-app-browser smoke passed. Chrome 149+ remains the secondary target; do not claim an unrecorded client smoke.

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

- Public YouTube URL: `https://www.youtube.com/watch?v=SdPH6nQEkvc`
- Local narrated master: retained outside the repository for owner review and recovery.
- Narration source: `docs/submission/DEMO_NARRATION.txt`
- Corrected duration: 2:48, with audio; it serves as both the explainer and working WebMCP demonstration.

### Screenshots

1. `docs/submission/screenshots/01-order-workspace.png` — authenticated synthetic order and five-step workflow.
2. `docs/submission/screenshots/02-staged-not-submitted.png` — exact item outcomes, fees, and **NOT SUBMITTED** state.
3. `docs/submission/screenshots/03-approval-required.png` — apply blocked before ordinary-page approval.
4. `docs/submission/screenshots/05-applied-once.png` — approved plan applied once in the local simulation.
5. `docs/submission/screenshots/06-duplicate-blocked.png` — repeat apply rejected without a second effect.

## Verified public URLs

- Live demo final value: `https://accessible-action-mode-returns.tinatsntx.chatgpt.site/`
- Public repository final value: `https://github.com/tinatsntx/accessible-action-mode-returns-public`
- YouTube demo final value: `https://www.youtube.com/watch?v=SdPH6nQEkvc`

## Owner completion checklist

- [ ] Complete owner-choice fields 28249, 28250, 28259, and 28260 accurately.
- [x] Select an open-source license and approve public repository visibility (Apache-2.0).
- [x] Approve judge-accessible Site access and verify the anonymous edge boundary.
- [x] Publish the under-three-minute narrated video on YouTube and verify logged-out playback.
- [x] Replace the three public-link placeholders with verified URLs.
- [ ] Create/finalize the Devpost project and obtain explicit final-submit confirmation before submitting.
