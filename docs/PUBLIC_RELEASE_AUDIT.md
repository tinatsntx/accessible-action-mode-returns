# Public release audit

Audit date: 2026-08-31

Status: **public release surfaces are live and verified; Devpost has not been submitted**.

## Current release state

| Surface | State |
| --- | --- |
| GitHub repository | Clean public Apache-2.0 snapshot: `https://github.com/tinatsntx/accessible-action-mode-returns-public` |
| Public release commit | `252414e5cec3a668eab6ea9436d10465449d74b9` on `main` |
| Submission-safe fallback | Protected tag and branch at `1b3665d53c5f2360eb390ef7809f80ab69949a4b` |
| Private development source | Private `shopify-live-proof` branch at `beba2b6d8fad24a6dd482f8d3878111177a64194` |
| Shopify work | Private `shopify-live-proof` branch; verified Levels 1–2 read-only proof against AAM Returns Test |
| Site | Public version 7 deployed from private source SHA `beba2b6d8fad24a6dd482f8d3878111177a64194`: `https://accessible-action-mode-returns.tinatsntx.chatgpt.site/` |
| License | Apache-2.0, visible in the public repository |
| Public video | Corrected 2:48 YouTube video: `https://www.youtube.com/watch?v=SdPH6nQEkvc`; anonymous playback verified |
| Devpost | Not submitted |
| Judge credentials/access | No testing credentials required; protected workspace APIs require the supported platform identity |
| Shopify integration | Read-only development-store path verified; live return processing remains out of scope |

## Current Shopify proof boundary

The 2026-08-30 proof targets `AAM Returns Test` (`aam-returns-test.myshopify.com`), a Basic Dev store with `shop.plan.partnerDevelopment = true`. The fictional, test-only, paid, fulfilled order `AAM-2048` contains three items: a `$74.00` jacket, `$96.00` stone shoes, and a `$119.00` coffee maker. Read-only `returnableFulfillments` and `returnCalculate` verified the hero result: jacket refund `$74.00`, size-9 shoe exchange at `$0.00`, and coffee-maker keep.

This is Shopify Levels 1–2 read-only proof. Staging and apply use isolated local D1 simulation. No live return, refund, label, fulfillment, exchange, or production merchant mutation occurred, and `returnProcess` was never used. Levels 3–4 remain owner-gated and were not attempted. This audit records the public demonstration release but does not claim Devpost submission.

## Release-candidate verification

As reverified locally on 2026-08-31:

- 109 of 109 Vitest tests passed across nine files.
- 2 of 2 Playwright tests passed.
- Typecheck, lint, production build, diff check, and production-only dependency audit passed locally; the production audit reported zero vulnerabilities.
- Private GitHub Actions run `33427396243` passed at source SHA `beba2b6d8fad24a6dd482f8d3878111177a64194`.
- Public GitHub Actions run `33453547721` passed at public SHA `252414e5cec3a668eab6ea9436d10465449d74b9`, including install, typecheck, lint, 109 Vitest tests, 2 Playwright tests, and build.

The clean public snapshot passed final secret, sensitive-file, link, build, accessibility, and browser scans. Anonymous edge checks returned `200` for the Site root and `401` for protected API calls, including forged identity headers. The authenticated in-app-browser smoke found exactly five live tool descriptors and no approval/reject/reset tool.

## Private Site version-6 journey evidence

The owner-authenticated in-app-browser journey passed against synthetic order `AAM-2048`. The live page showed the generic `Signed-in shopper` label and exposed exactly five live WebMCP descriptors. `get_order` and `get_return_exchange_options` returned Shopify-authoritative data. `stage_resolution_plan` returned `PLAN-6E362B18` with the exact `$74.00` jacket refund, size-9 shoe exchange at `$0.00`, coffee-maker keep, and free QR drop-off explicitly labeled as a simulated demo. Apply before approval was rejected; an ordinary-page action approved the exact plan; `get_resolution_plan` reflected that approval; and `apply_approved_resolution` succeeded exactly once in `simulated_only` mode, yielding local `order-v2`, the `$74.00` pending refund, and the `Stone · Size 9` exchange reservation. Reusing the idempotency key was rejected with `DUPLICATE_EXECUTION`; a final read still showed `order-v2`, with only the jacket and shoes at `item-v2`, and the browser console remained error-free.

This is private owner-session evidence only. The apply result changed isolated application state from order version 1 to version 2; it did not mutate Shopify, create a real refund or exchange, reserve real inventory, or buy a label. It is not public-access or clean-session judge evidence.

## Safety and privacy audit

- No access token, client secret, connector credential, shop email, real customer data, address, phone, payment data, or full order data was added to the repository or client.
- The Shopify fixture uses only fictional customer/order values in the private Dev store; no real customer data is part of the proof.
- No production/ambiguous Shopify mutation was made.
- No real return, refund, payment, fulfillment, inventory allocation, label, carrier, or `returnProcess` effect occurred.
- The local synthetic workspace remains the only verified end-to-end execution path; Shopify evidence is read-only.
- Tracked personal filesystem paths and the synthetic card-brand/last-four label were removed from the release candidate and recaptured media.
- The browser workspace snapshot no longer returns the raw authenticated platform actor ID.
- The reproducible demo capture accepts loopback URLs only, rejects embedded credentials and non-loopback hosts, and writes to an ignored output path.
- The historical Shopify connector identifier and broad unused scope inventory were removed from public-facing documentation; the current adapter boundary is read-only.
- Intake Rescue remains outside this release and was not modified.
- The current release tree is clean in the secret and sensitive-file scan; private Git history and ignored browser artifacts are excluded from the planned public snapshot.

## Owner decisions still required

- Complete the Devpost submitter type, country, learning-level, and career-value fields.
- Approve the final Devpost content and submission with a separate explicit confirmation.
- If desired later, separately authorize Shopify Levels 3–4 request/processing work with an explicit mutation and production-safety review. That work is not part of this audit.

No checked submission item should be inferred from this audit. See [OWNER_GATES.md](OWNER_GATES.md), [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md), and [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md).
