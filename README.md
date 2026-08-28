# Accessible Action Mode — Returns & Exchanges

**Say what you need. Review one clear plan. Approve when ready.**

Accessible Action Mode turns a complicated authenticated return flow into a small set of explicit WebMCP actions. A shopper can describe the outcome they want in plain language; the merchant website remains authoritative about eligibility, deadlines, inventory, fees, refund methods, and order state; the shopper reviews one accessible plan before anything is submitted.

## Core product statement

> Return or exchange items without fighting through a complicated form.

## Product principle

> **The agent understands. The merchant site decides what is allowed. The shopper approves.**

## Hackathon proof

The OpenAI WebMCP Challenge build demonstrates one complete authenticated workflow:

1. Read one fictional order with three delivered items.
2. Retrieve authoritative item-level return and exchange options.
3. Stage a conditional multi-item resolution plan.
4. Show the exact refund, exchange, fees, deadline, and drop-off method on the ordinary page.
5. Require shopper approval on the page.
6. Revalidate the order and apply the approved unchanged plan exactly once.
7. Reject duplicate or stale execution visibly.

The ordinary interface remains fully usable without an agent.

## Demo request

> Return the blue jacket. Exchange the running shoes for size 9 only if there is no additional cost; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.

## Planned WebMCP tools

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

There is deliberately **no approval WebMCP tool**. Approval and rejection occur only on the authenticated ordinary webpage.

## Start here

- [Mission](docs/MISSION.md)
- [Vision](docs/VISION.md)
- [Project contract](docs/PROJECT_CONTRACT.md)
- [Product requirements](docs/PRD.md)
- [Tool contracts](docs/TOOL_CONTRACTS.md)
- [Technical specification](docs/TECHNICAL_SPEC.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [Accessibility and safety](docs/ACCESSIBILITY_AND_SAFETY.md)
- [Evaluation plan](docs/EVALUATION_PLAN.md)
- [Shopify path](docs/SHOPIFY_PATH.md)
- [Demo plan](docs/DEMO_SCRIPT.md)
- [Provenance](docs/PROVENANCE.md)
- [Decision log](docs/DECISION_LOG.md)
- [Owner gates](docs/OWNER_GATES.md)
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md)
- [Codex kickoff prompt](CODEX_KICKOFF_PROMPT.md)

## Hard boundaries

- No real shopper data in the public hackathon build.
- No real refunds, exchange fulfillment, payment capture, shipping-label purchase, or merchant mutation without explicit owner authorization.
- No agent approval tool.
- No claim that WebMCP replaces normal web accessibility.
- No claim of proven disability impact until tested with real users.
- No hidden or ambiguous mutation tools.
- No new product surfaces unless they improve the single return-and-exchange journey.
- Do not modify or delete the existing Intake Rescue repository or local folder.

## Current source basis

This direction comes from the million-user WebMCP research and the decision to combine:

- **Accessible Action Mode** as the long-term interaction model.
- **Returns and exchanges** as the first concrete, commercially deployable workflow.

Official technical references are listed in the project documents.
