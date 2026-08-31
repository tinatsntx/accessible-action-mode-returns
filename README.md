# Accessible Action Mode — Returns & Exchanges

**Say what you need. Review one clear plan. Approve when ready.**

Accessible Action Mode is an authenticated returns-and-exchanges demo for the OpenAI WebMCP Challenge. It defaults to deterministic synthetic data and also supports a private, read-only Shopify development-store source. The agent can understand a conditional multi-item request, but the merchant page remains authoritative about policy, inventory, fees, versions, approval, and simulated execution.

## Working proof

The deterministic order `AAM-2048` contains a blue field jacket, running shoes, and a coffee maker. The hero request resolves to:

- refund the jacket for `$74.00`;
- exchange the shoes for size 9 at `$0.00`, otherwise refund them;
- keep the coffee maker;
- use a free QR drop-off;
- stage only until the signed-in shopper approves the exact plan on the ordinary page.

The normal interface remains usable when WebMCP is unavailable.

## Live demo

Current live deployment: [Accessible Action Mode — Returns & Exchanges](https://accessible-action-mode-returns.tinatsntx.chatgpt.site/). It is an owner-authenticated development deployment while the public challenge release is being prepared; anonymous access is not evidence of judge access. The demo uses fictional order data and keeps all return, exchange, refund, label, and fulfillment effects simulated locally.

## Shopify proof status — 2026-08-30

The connector is now authorized to **AAM Returns Test** (`aam-returns-test.myshopify.com`), a Basic Shopify development store with `shop.plan.partnerDevelopment = true`. The fictional `AAM-2048` order is `test:true`, paid, fulfilled, and contains exactly three fictional items. Read-only `returnableFulfillments` and `returnCalculate` evidence produced the jacket `$74.00` refund, the size-9 shoe exchange at `$0.00`, and the coffee-maker keep outcome. This reaches Shopify Levels 1–2.

Levels 3–4 were not attempted, and `returnProcess` was never used. No live return, refund, label, or fulfillment mutation occurred. The private dual-source implementation is deployed owner-only from `shopify-live-proof`; the CLI helper app has read-only scopes only, and client-credential runtime authorization remains separate from connector authorization.

See the [10x plan](docs/TEN_X_PLAN.md), [current and historical MCP discovery](docs/SHOPIFY_MCP_DISCOVERY.md), [fixture record](docs/SHOPIFY_TEST_FIXTURE.md), and [10x verification](docs/TEN_X_VERIFICATION.md).

## Historical Shopify gate — 2026-08-28

Read-only Shopify MCP discovery found an empty Trial shop with `shop.plan.partnerDevelopment = false`. That failed the required development-store safety gate, so no Shopify write, test fixture, adapter, runtime credential, product-code change, or Site deployment was performed during that historical pass. The later Dev-store proof above supersedes that store state without changing the no-write boundary.

## WebMCP tools

The page registers exactly five tools after its authenticated workspace loads:

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

There is deliberately no approval, rejection, reset, or stale-state tool. Approval and rejection are ordinary-page controls. Apply revalidates the approved plan and rejects duplicate, expired, stale-order, stale-plan, policy-change, and rejected-plan executions without a second business effect.

## Local development

Requirements: Node.js 22.13 or newer and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Local development uses a synthetic identity stored for the browser session; non-local and production requests require the platform identity headers supplied by the hosting environment.

For the browser suite, install the local Chromium binary once:

```bash
npx playwright install chromium
```

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

Vitest covers authentication, request validation, deterministic policy, the five tool contracts, the complete historical-to-current D1 migration chain, workspace isolation, approval, stale and expiry guards, atomic exactly-once apply, reset, audit ordering, and indexes. Playwright invokes the actual registered execute closures and also checks the ordinary keyboard/reflow/reduced-motion/axe path.

The short, reproducible walkthrough is documented in the [demo script](docs/DEMO_SCRIPT.md). It shows the verified Shopify development-store reads separately from the local simulated apply boundary; it does not perform a live return, refund, label, inventory, fulfillment, or merchant mutation.

To reproduce the synthetic five-tool screenshot and browser-video capture, start the app on port 3100 in one terminal, then run the capture command in another:

```bash
npm run dev -- --port 3100
npm run capture:submission
```

The capture uses a unique local synthetic identity, invokes the actual registered execute closures, and writes ignored artifacts under `output/submission`. `AAM_DEMO_URL` must be an `http://` or `https://` loopback URL whose host is exactly `localhost`, `127.0.0.1`, or `::1`; credentials, other protocols, and non-loopback hosts are rejected before Chromium launches. Set `AAM_CAPTURE_DIR` to choose another output folder. Do not point the script at a production store or real customer data.

Current synthetic proof and environment details are recorded in [docs/VERIFICATION.md](docs/VERIFICATION.md). Current Shopify development-store evidence, the 87-test combined suite, private deployment record, and retained historical gate are in [docs/TEN_X_VERIFICATION.md](docs/TEN_X_VERIFICATION.md).

## Architecture and boundaries

- Vinext/React, TypeScript, D1/Drizzle, Vitest, Playwright, and `document.modelContext.registerTool(...)`.
- One server-derived synthetic workspace per authenticated principal; resource IDs never select another principal's workspace.
- Integer-minor-unit money, captured order/item/policy/plan versions, expiring plans, ordinary-page approval attribution, atomic D1 apply, idempotency ledger, and ordered audit events.
- Synthetic storefront remains the default judge-safe mode. Private Shopify development reads are now evidenced separately; no real shopper, payment, address, return, refund, fulfillment, label purchase, or production merchant mutation is part of this proof.
- WebMCP augments normal web accessibility; it does not replace it.
- The original Intake Rescue repository and local checkout remain untouched. Immutable migrations `0000`–`0003` remain for safe upgrade compatibility; a fresh database therefore contains empty legacy tables, but the returns runtime reads and writes only the `0004` domain and seeds no healthcare data.

## Project documents

- [Product requirements](docs/PRD.md)
- [Tool contracts](docs/TOOL_CONTRACTS.md)
- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Accessibility and safety](docs/ACCESSIBILITY_AND_SAFETY.md)
- [Evaluation plan](docs/EVALUATION_PLAN.md)
- [Decision log](docs/DECISION_LOG.md)
- [Owner gates](docs/OWNER_GATES.md)
- [Shopify path](docs/SHOPIFY_PATH.md)
- [Shopify 10x plan](docs/TEN_X_PLAN.md)
- [Shopify MCP discovery](docs/SHOPIFY_MCP_DISCOVERY.md)
- [Shopify MCP input schemas](docs/SHOPIFY_MCP_TOOL_SCHEMAS.md)
- [Shopify fixture status](docs/SHOPIFY_TEST_FIXTURE.md)
- [Shopify 10x verification](docs/TEN_X_VERIFICATION.md)
- [Usability study plan](docs/USABILITY_STUDY_PLAN.md)
- [Usability results template](docs/USABILITY_RESULTS_TEMPLATE.md)
- [Public release audit](docs/PUBLIC_RELEASE_AUDIT.md)
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md)

## License and provenance

No open-source license has been selected for this repository yet. An owner-approved license and a public repository are required before challenge submission; do not treat the current private deployment as permission to redistribute the code.

This project was developed during the WebMCP Challenge. It reuses entrant-owned WebMCP, shared-state, safety, and accessibility infrastructure from the separate Intake Rescue project, while the returns-and-exchanges data model, tool contracts, merchant rules, fixtures, evaluations, and demonstration were newly implemented here. See the [provenance record](docs/PROVENANCE.md) for the complete boundary.

Repository visibility, site visibility, license selection, real Shopify credentials/effects, demo-video publication, and Devpost submission remain separate owner-gated actions.
