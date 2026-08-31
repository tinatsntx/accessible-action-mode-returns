# Implementation Plan

## Status — August 30, 2026

The local synthetic vertical slice, source-aware product behavior, deterministic safety tests, and automated accessibility/browser checks are implemented. Shopify development-store Levels 1–2 are also complete for the allowlisted `aam-returns-test.myshopify.com` store and fictional `AAM-2048` order: the server-only client-credentials adapter reads the order, returnable fulfillments, replacement inventory, and read-only `returnCalculate` result. The adapter has no Shopify write path; staging, page approval, audit, and exactly-once apply remain local `simulated_only` behavior.

The private Site deployment is complete; the next active gate is the owner-authenticated in-app-browser Shopify workflow proof. CI, public visibility, license selection, video publication, Devpost submission, and any provider write integration are not claimed complete. This document retains the planned schedule below for delivery context; current executable evidence is recorded in `docs/VERIFICATION.md` and the current Shopify evidence in `docs/TEN_X_VERIFICATION.md`.

## Deadline

Official submission deadline:

```text
September 3, 2026
1:00 p.m. Pacific
3:00 p.m. Central
```

Internal submission deadline:

```text
September 3, 2026
11:00 a.m. Central
```

## Safety rule

The existing Intake Rescue local folder, GitHub repository, and live site remain untouched as a fallback.

## Phase 0 — Create the new project safely

1. Verify the Intake Rescue working tree is clean.
2. Create the new local folder:
   `C:\Users\mstin\OneDrive\Documents\03 - Personal\Accessible Action Mode - Returns and Exchanges`
3. Clone/copy Intake Rescue into the new folder without hard links and preserve history.
4. Rename the old remote so no command can push to Intake Rescue accidentally.
5. Add this starter documentation.
6. Create a pivot-baseline commit.
7. Create a new private GitHub repository:
   `tinatsntx/accessible-action-mode-returns`
8. Push only the new folder to the new repository.
9. Keep access private until the owner authorizes publication.

## Phase 1 — Twenty-four-hour vertical slice

Required before broader conversion:

```text
Synthetic authenticated order
→ get_order
→ get_return_exchange_options
→ stage_resolution_plan
→ ordinary page shows exact plan
→ page approval
→ apply_approved_resolution
→ duplicate rejection
```

### Work

- Replace clinic seed with one order and three items.
- Replace queue summary with order summary.
- Replace recovery plan with resolution plan.
- Preserve workspace isolation, approval, versions, idempotency, and audit.
- Register all five tools.
- Keep synthetic mode as the default fallback and place provider reads behind a source adapter.
- Deploy a private live Site.
- Verify in ChatGPT's in-app browser.
- Record one rough proof clip.

### Gate

If this vertical slice is not working reliably by the end of the first full implementation day, stop feature work and diagnose before proceeding. Do not delete Intake Rescue.

## Phase 2 — Complete product behavior

- Add authoritative item options.
- Add conditional exchange fallback.
- Add fees and free drop-off selection.
- Add plain-language plan review.
- Add stale-order test.
- Add plan expiry.
- Add structured errors.
- Add ordinary-page fallback.
- Add activity timeline.
- Complete deterministic tests.

## Phase 3 — Accessibility hardening

- Keyboard-only walkthrough.
- Visible focus.
- Correct landmarks/headings.
- Screen-reader labels and live regions.
- 200% zoom.
- Reduced motion.
- Color-independent status.
- Plain-language review.
- Large targets.
- Accessibility statement that avoids overclaiming.
- Automated accessibility checks plus documented manual checks.

## Phase 4 — Shopify development-store read path

The safe, completed integration boundary is read-only Levels 1–2 proof:

1. Verify the Partner development-store gate and use only `aam-returns-test.myshopify.com`.
2. Use the fictional, tagged `AAM-2048` order (`gid://shopify/Order/6127714500659`) and reject any other store, order, SKU, currency, price, quantity, or fulfillment shape.
3. Authenticate only on the server with `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET`; exchange a temporary Admin token in memory and never expose or persist credentials.
4. Pin Admin GraphQL `2026-07` and read the order, returnable fulfillments, replacement variant/inventory, and `returnCalculate` only.
5. Normalize reads into source-specific, sanitized D1 snapshots keyed to the authenticated source workspace. Preserve synthetic mode as the default fallback.
6. Keep Shopify's unknown deadline explicit and label the local free method `Free QR drop-off (simulated demo)`; neither is represented as Shopify-authored policy.
7. Route the result through the same five-tool, page-approval, local `simulated_only` apply workflow. Never call `returnProcess` or any provider mutation.

The earlier Trial-shop `partnerDevelopment = false` result is retained as historical evidence. A future provider write design would require then-current official APIs, scopes, protected-customer-data review, and a separate owner safety gate; it is not part of this implementation and must not block the synthetic demo.

## Daily schedule (historical plan)

The dated schedule below is retained as project history. The current status and Phase 4 section above supersede any earlier statement that Shopify work was pending.

### August 27 — Project creation

- Create local folder and new private GitHub repository.
- Add docs.
- Create pivot-baseline commit.
- Verify the existing Intake Rescue project remains untouched.
- Start tool/data-model conversion.

### August 28 — Full vertical slice

- Order and item schema.
- Deterministic fixture.
- `get_order`.
- `get_return_exchange_options`.
- `stage_resolution_plan`.
- Plan review.
- Page approval.
- `apply_approved_resolution`.
- Private deployment and live proof.

### August 29 — Correctness and safety

- Conditional fallback.
- Fees and return method.
- Plan expiry.
- Stale order/plan rejection.
- Duplicate execution.
- Atomic failure tests.
- Tool-selection evaluations begin.

### August 30 — Feature freeze

- Ordinary-page fallback.
- Activity timeline.
- Final data copy.
- End-to-end tests.
- Rough three-minute video.
- Feature freeze by end of day.

### August 31 — Accessibility and Shopify path

- Accessibility hardening and manual checks.
- Shopify development-store read-path attempt.
- README and architecture updates.
- No new product surfaces.

### September 1 — Submission materials

- Final evals.
- Screenshots.
- Devpost description.
- Final demo script.
- First complete video recording.
- Owner selects open-source license.
- Prepare public access changes.

### September 2 — Final QA and recording

- Clean-session tests.
- ChatGPT in-app browser.
- Chrome 149+.
- Logged-out app/repo access.
- Final video and YouTube upload.
- Complete Devpost draft.
- Freeze code and deployment that evening.

### September 3 — Submit

- Recheck official rules.
- Verify site, repository, license, video, and instructions.
- Submit by 11:00 a.m. Central.
- Do not modify submitted project materials during judging.

## Cut list

Cut in this order:

1. Decorative animation.
2. Shopify provider write integration (already outside this implementation).
3. Multiple orders.
4. Merchant settings.
5. Extra return methods.
6. Extra stale-state demos in the video.
7. Analytics.

The allowlisted Shopify read-only path is retained as Levels 1–2 evidence; it is not a provider write integration.

Never cut:

- Five WebMCP tools.
- Authoritative options.
- Conditional multi-item plan.
- Plain-language review.
- Page-only approval.
- Apply exactly once.
- Duplicate/stale rejection.
- Ordinary accessible fallback.
- Public working demo.
