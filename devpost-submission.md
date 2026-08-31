# Title

Accessible Action Mode — Returns & Exchanges

## One-line Summary

Say what you need, review one clear return or exchange plan, and approve it only when ready.

## Submission Readiness Notes

This is an internal, paste-ready Devpost draft. Nothing has been submitted. The project is a new, separate returns-and-exchanges build created during The WebMCP Challenge. It reuses entrant-owned WebMCP safety and shared-state infrastructure from an earlier synthetic project, while the commerce model, tools, policy, accessible shopper experience, fixtures, evaluations, and demonstration were newly implemented here.

The release candidate, corrected screenshots, and narrated 2:48 demo video are prepared. Private Site version 6 at exact source SHA `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457` passed an owner-authenticated in-app-browser smoke for `AAM-2048`, showing the generic `Signed-in shopper` label, exactly five live WebMCP descriptors, and no console errors. GitHub Actions run `33401292677` passed install, typecheck, lint, 87 Vitest tests, 2 Playwright tests, and build at that SHA. The corrected video is saved as private YouTube draft `SdPH6nQEkvc` with its thumbnail, English captions, audience setting, and checks complete. The remaining owner-gated items are selecting an open-source license, creating and approving a clean public snapshot repository, making the Site judge-accessible, making the video public after final action-time confirmation, completing personal form fields, and approving the final Devpost submission.

## Public Demo Link

`TBD — owner approval required before changing the current owner-only Site to judge-accessible access`

The current owner-only deployment is recorded in `docs/PUBLIC_RELEASE_AUDIT.md`; no judge-accessible public Site link has been approved.

## Public Repository Link

`TBD — owner must select a license and approve a clean public snapshot repository`

The private development repository is not the publication target; insert the clean snapshot URL only after it is created, scanned, and approved.

## Demo Video

`TBD — corrected private YouTube draft SdPH6nQEkvc is ready; make it public after final action-time confirmation and verify logged-out playback`

The single video serves as both the project explainer and working WebMCP demonstration. It includes audio and is below the three-minute limit.

## Project metadata

- **Challenge:** The WebMCP Challenge
- **Project name:** Accessible Action Mode — Returns & Exchanges
- **Tagline:** A shopper-controlled WebMCP workflow for conditional multi-item returns and exchanges.
- **App status:** New. This is a separate returns-and-exchanges project created during the challenge period; inherited infrastructure is disclosed under Provenance below.
- **Submitter type:** `TBD — Individual, Team of Individuals, or Organization`
- **Country:** `TBD — owner selects the accurate country or countries of residence`
- **Organization:** `TBD — leave blank unless applicable`
- **Target AI clients:** ChatGPT in-app browser (primary target); Chrome 149+ with WebMCP enabled (secondary target). The version-6 owner-authenticated in-app-browser journey discovered exactly five live WebMCP descriptors, read and staged `AAM-2048`, enforced ordinary-page approval, applied the approved plan once in `simulated_only` mode, rejected a duplicate apply, and produced no console errors. A clean-session judge smoke remains a release gate.
- **AI tools used:** ChatGPT as the browser-agent client; Codex as the development assistant for specification, implementation, tests, accessibility checks, and deployment preparation.
- **Learning level:** `TBD — None, Moderate, or Significant`
- **AI career value:** `TBD — Yes or No`

## Problem

Returning one item is usually straightforward. A request such as “refund the jacket, exchange the shoes for size 9 only if the exchange is free, keep the coffee maker, and use a free drop-off” crosses several decisions: item eligibility, delivery state, replacement inventory, exchange price, fees, refund destination, and the shopper’s final authority to submit.

Most existing return interfaces make the shopper translate that one intent into a long series of page-specific choices. An agent that merely clicks those controls must guess at policy meaning, changing state, and which step creates a real consequence.

## Solution

Accessible Action Mode — Returns & Exchanges lets a shopper state that outcome once. The active merchant page remains authoritative about the order and policy. A compatible browser agent uses five explicit WebMCP tools to read the current order, read return and exchange options, stage one exact resolution plan, read the same plan the shopper sees, and apply it only after the shopper approves it on the ordinary page.

The result is a shared, reviewable action rather than a sequence of guessed clicks. The shopper sees the item-level outcomes, money, method, approval state, and safety status in plain language. The agent can explain and prepare the work, but the page decides what is allowed and the shopper approves the consequential step.

## Why This Matters

Returns are a high-friction, high-consequence workflow. A wrong size, fee, refund destination, or duplicate action can cost both the shopper and merchant. The project demonstrates a more accessible collaboration model: the agent handles structured preparation, the page exposes authoritative rules and state, and the human retains visible control over the irreversible step.

### Why WebMCP is load-bearing

Without WebMCP, an agent has to infer the meaning of page-specific widgets, labels, disabled states, and policy text. That is particularly fragile for a conditional multi-item return. WebMCP makes the page’s intended actions explicit: names, descriptions, constrained inputs, current state, and side-effect boundaries are available to the browser agent. The same server services update the ordinary page, so the agent and shopper do not maintain separate plans.

WebMCP is not being used as a generic automation wrapper. The five tools expose the merchant-authoritative workflow itself, while approval, rejection, reset, and test-state controls remain ordinary-page actions. There is deliberately no agent-facing approval or rejection tool.

## Key Features

- Exactly five narrowly scoped tools, with no approval or rejection tool.
- Merchant-authoritative order and return-option reads.
- A staged, expiring, versioned plan with no business side effect.
- Ordinary-page approval with actor, timestamp, and plan attribution.
- Exactly-once simulated apply with stale, expiry, policy, and duplicate guards.
- A complete keyboard-accessible page fallback when WebMCP is unavailable.
- Isolated synthetic workspaces and an ordered audit trail.

### What the shopper and agent do together

1. The shopper opens the authenticated order page and states the desired outcome in plain language.
2. The agent calls `get_order` and `get_return_exchange_options` to read current order and policy-bound options.
3. The agent calls `stage_resolution_plan` to create a reviewable draft. Staging has no provider or business side effect.
4. The page displays the exact plan and keeps it marked **NOT SUBMITTED** until the shopper approves it.
5. The shopper uses the ordinary accessible page to approve or reject the exact plan. Approval is attributable to the signed-in page user; it is not a WebMCP tool.
6. After approval, the agent can call `get_resolution_plan` and `apply_approved_resolution`.
7. Apply rechecks authorization, approval, policy, order and plan versions, expiry, and idempotency. A duplicate, stale, expired, rejected, or changed plan fails without a second business effect.

### Demonstrated scenario

The deterministic fixture is the fictional test order `AAM-2048`:

- Midnight Field Jacket — `$74.00` refund.
- Stone Running Shoes, size 8.5 — exchange to size 9 at `$0.00` additional cost.
- Matte Countertop Coffee Maker — keep.
- Free QR drop-off — selected by the local synthetic policy.
- Total refund — `$74.00`.
- Additional cost — `$0.00`.
- Final state before approval — **NOT SUBMITTED**.

The expected agent journey is:

```text
get_order
get_return_exchange_options
stage_resolution_plan
page approval
get_resolution_plan
apply_approved_resolution
repeat apply → DUPLICATE_EXECUTION, no second simulated effect
```

## Architecture

The application uses TypeScript, React/Vinext, D1/Drizzle, deterministic policy functions, and `document.modelContext.registerTool(...)`. Each authenticated principal receives an isolated workspace. The workflow captures order, item, policy, and plan versions; stores an expiring plan; records approval attribution; enforces exactly-once apply with an idempotency ledger; and emits ordered audit events without exposing unnecessary sensitive values.

The ordinary page is a complete fallback when WebMCP is unavailable. It supports the same review, approve, reject, reset, and simulated-apply journey with keyboard operation, visible focus, plain-language status, live-region errors, responsive layout, reduced-motion support, and an accessibility scan path. WebMCP supplements ordinary accessibility; it does not make an inaccessible page compliant by itself.

## How We Used AI

ChatGPT is the primary browser-agent client in the demonstrated collaboration. It discovers the page-provided WebMCP contracts, translates the shopper’s natural-language constraints into valid tool inputs, reads the authoritative result, and explains the staged plan. It cannot approve the plan; the shopper must do that on the ordinary page.

## How We Used Codex

Codex helped turn the product contract into implementation, deterministic fixtures, accessibility behavior, tests, deployment preparation, and the reproducible five-tool demo capture. Human review set the safety boundaries, validated claims against the running application, and retained control of credentials, publication, and submission.

## Shopify evidence and safety boundary

The project includes a private, server-only read path for the owner-authorized Shopify development store **AAM Returns Test** (`aam-returns-test.myshopify.com`). The store passed the development-store safety gate with `shop.plan.partnerDevelopment = true`. Its order `AAM-2048` is fictional, test-only, paid, fulfilled, and contains the three fixture items.

The verified provider proof is Shopify Levels 1–2: read-only order/returnability/calculation evidence using `returnableFulfillments` and `returnCalculate`. Those reads support the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep result.

This is not a live returns integration. Staging and apply use an isolated local D1 simulation, including when the Shopify read source is selected. No real return, refund, payment, fulfillment, inventory reservation, shipping label, carrier action, merchant contact, or production Shopify mutation is performed. `returnProcess` was never used. The Shopify helper app has read-only scopes, and connector authorization is separate from any future deployed-runtime authorization.

## Verification evidence

As reverified locally and in remote CI on August 31, 2026:

- Combined unit/integration suite: **87 of 87 passed** across eight files.
- Playwright end-to-end suite: **2 of 2 passed**.
- Typecheck, lint, production build, diff check, and runtime dependency audit: passed locally; the production-only audit reported zero vulnerabilities.
- GitHub Actions run `33401292677` passed at exact source SHA `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457`, including install, typecheck, lint, 87 Vitest tests, 2 Playwright tests, and build.
- The tests cover authentication, validation, deterministic policy, the five tool contracts, migrations, workspace isolation, approval, expiry and stale-state guards, atomic exactly-once apply, reset, audit ordering, indexes, and Shopify adapter reads.

The owner-authenticated in-app-browser journey for version 6 also passed against `AAM-2048`. It showed the generic `Signed-in shopper` label, discovered exactly five live WebMCP descriptors, read Shopify-authoritative order and option data, staged the exact `$74.00` refund / size-9 `$0.00` exchange / keep plan, rejected apply before ordinary-page approval, read back the approved plan, applied it once in `simulated_only` mode, rejected a duplicate apply without a second effect, and produced no console errors. A clean-session judge smoke must still be completed after public access is approved.

## Screenshot Shot List

1. [Authenticated order workspace](docs/submission/screenshots/01-order-workspace.png) — synthetic order `AAM-2048` and the five-step workflow.
2. [Staged plan](docs/submission/screenshots/02-staged-not-submitted.png) — exact item outcomes, money, free drop-off, and **NOT SUBMITTED** state.
3. [Approval guard](docs/submission/screenshots/03-approval-required.png) — agent apply blocked before page approval.
4. [Exactly-once apply](docs/submission/screenshots/05-applied-once.png) — approved plan applied once in the local simulation.
5. [Duplicate protection](docs/submission/screenshots/06-duplicate-blocked.png) — repeated apply rejected without a second simulated effect.

## Testing instructions — finalize after the public release gate

Use the final **Live demo URL** above in ChatGPT’s in-app browser, or Chrome 149+ with WebMCP enabled. If the deployment requires authentication, use the minimum synthetic-demo access instructions supplied in the Devpost form; do not use real customer or merchant credentials.

1. Load the authenticated synthetic workspace and confirm that the page exposes exactly five tools.
2. Use order `AAM-2048` and request: “Return the jacket. Exchange the shoes for size 9 only if it is free; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.”
3. Invoke `get_order`, `get_return_exchange_options`, and `stage_resolution_plan` in that order.
4. Confirm the page shows the jacket refund, size-9 even exchange, coffee-maker keep, free QR drop-off, `$74.00` total refund, `$0.00` additional cost, and **NOT SUBMITTED**.
5. Confirm `apply_approved_resolution` fails with `APPROVAL_REQUIRED` before ordinary-page approval.
6. Approve the exact plan on the page, then invoke `get_resolution_plan` and `apply_approved_resolution`.
7. Repeat apply with the same or a different idempotency key. Confirm the visible duplicate rejection and no second simulated execution, refund, or exchange.
8. Use the page-only reset control before another run. All effects are synthetic and simulated.

If WebMCP is unavailable, use the ordinary page controls. The page should explain that the agent-enhanced pathway is unavailable while leaving the structured form, review, approval, rejection, and simulated apply journey usable.

## Provenance and originality

Accessible Action Mode — Returns & Exchanges was developed during the WebMCP Challenge. It reuses entrant-owned WebMCP safety and shared-state infrastructure first built earlier in the same challenge for a separate synthetic workflow. The return and exchange data model, tool contracts, merchant rules, accessible shopper experience, fixtures, evaluations, and demonstration were newly implemented for this submission. No third-party proprietary code or real customer data is included.

The public demo uses fictional storefront and product branding. The Shopify development-store proof uses only synthetic test data. The original Intake Rescue project remains outside this repository and is not modified by this build.

## Future Shopify product path

The challenge build intentionally stops at a safe proof boundary. A production Shopify product would require a separately authorized app with shop-scoped installation and OAuth, encrypted per-shop credential handling, buyer/customer-account authentication where appropriate, embedded merchant or customer UI, uninstall and compliance webhooks, generalized order and policy mapping, reconciliation for ambiguous external responses, operational monitoring, support and privacy materials, and a reviewed public distribution path.

The future product is not “an AI that gives refunds.” The intended product is an agent-ready, accessible return doorway that uses the merchant’s own policy and order state, shows the shopper one exact plan, and submits only after approval. No public-App-Store readiness or live Shopify return processing is claimed in this submission.

## Known Limitations

- The public challenge experience uses fictional data and a local D1 execution simulation.
- Shopify development-store evidence is read-only; no live return, refund, exchange, label, payment, fulfillment, or inventory mutation occurs.
- This release is not a downloadable Shopify app and does not include per-shop OAuth, billing, compliance webhooks, or App Store distribution.
- Judge-accessible Site behavior and logged-out YouTube playback remain release gates until the final access and publication actions are completed.

## TODO Official Form Fields

- **Submitter type:** `TBD — Individual, Team of Individuals, or Organization`
- **Country:** `TBD — owner selects the accurate country or countries of residence`
- **Organization:** `TBD — leave blank unless applicable`
- **Learning level:** `TBD — None, Moderate, or Significant`
- **AI career value:** `TBD — Yes or No`
- **Testing instructions / credentials:** `TBD — provide only the minimum synthetic-demo instructions needed by judges`

Owner completion checklist:

- [ ] Select and add an open-source license.
- [ ] Approve the exact release commit and clean public snapshot repository visibility.
- [ ] Approve and verify judge-accessible Site behavior from a clean session.
- [ ] Record and approve the under-three-minute demo video with audio.
- [ ] Publish the corrected video publicly on YouTube after final action-time confirmation and test logged-out playback.
- [ ] Replace the three submission-link placeholders.
- [ ] Complete the remaining personal Devpost form fields accurately.
- [ ] Create/finalize the Devpost project and submit before the official deadline.
