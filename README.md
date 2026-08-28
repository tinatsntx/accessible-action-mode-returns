# Accessible Action Mode — Returns & Exchanges

**Say what you need. Review one clear plan. Approve when ready.**

Accessible Action Mode is a synthetic, authenticated returns-and-exchanges demo for the OpenAI WebMCP Challenge. The agent can understand a conditional multi-item request, but the merchant page remains authoritative about policy, inventory, fees, versions, approval, and execution.

## Working proof

The deterministic order `AAM-2048` contains a blue field jacket, running shoes, and a coffee maker. The hero request resolves to:

- refund the jacket for `$74.00`;
- exchange the shoes for size 9 at `$0.00`, otherwise refund them;
- keep the coffee maker;
- use a free QR drop-off;
- stage only until the signed-in shopper approves the exact plan on the ordinary page.

The normal interface remains usable when WebMCP is unavailable.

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
npm install
npm run dev
```

Open `http://localhost:3000`. Local development uses a synthetic identity stored for the browser session; non-local and production requests require the platform identity headers supplied by the hosting environment.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

Vitest covers authentication, request validation, deterministic policy, the five tool contracts, the complete historical-to-current D1 migration chain, workspace isolation, approval, stale and expiry guards, atomic exactly-once apply, reset, audit ordering, and indexes. Playwright invokes the actual registered execute closures and also checks the ordinary keyboard/reflow/reduced-motion/axe path.

Current proof and environment details are recorded in [docs/VERIFICATION.md](docs/VERIFICATION.md).

## Architecture and boundaries

- Vinext/React, TypeScript, D1/Drizzle, Vitest, Playwright, and `document.modelContext.registerTool(...)`.
- One server-derived synthetic workspace per authenticated principal; resource IDs never select another principal's workspace.
- Integer-minor-unit money, captured order/item/policy/plan versions, expiring plans, ordinary-page approval attribution, atomic D1 apply, idempotency ledger, and ordered audit events.
- Synthetic storefront only. No real shopper, payment, address, Shopify, refund, exchange-fulfillment, label-purchase, or merchant mutation.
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
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md)

Repository visibility, site visibility, license selection, real Shopify credentials/effects, demo-video publication, and Devpost submission remain separate owner-gated actions.
