# Project Contract

## Project

**Accessible Action Mode — Returns & Exchanges**

Repository target:

```text
tinatsntx/accessible-action-mode-returns
```

Local-folder target:

```text
C:\Users\mstin\OneDrive\Documents\03 - Personal\Accessible Action Mode - Returns and Exchanges
```

## Frozen product statement

> A merchant website exposes authoritative return and exchange actions through WebMCP so a shopper can describe a conditional multi-item outcome, review one accessible resolution plan, and safely apply the approved unchanged plan.

## Frozen demo scenario

Order `AAM-2048` contains:

| Item | Price | Initial state |
|---|---:|---|
| Blue jacket | $74.00 | Delivered and returnable |
| Running shoes, size 8.5 | $96.00 | Delivered; size 9 available for an even exchange |
| Coffee maker | $119.00 | Delivered; shopper keeps it |

Shopper request:

> Return the blue jacket. Exchange the running shoes for size 9 only if there is no additional cost; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.

Expected staged result:

- Blue jacket: refund $74.00 to masked original payment method.
- Running shoes: exchange for size 9 at $0 additional cost.
- Coffee maker: no action.
- Drop-off: free QR-code drop-off.
- Total refund: $74.00.
- Status: not submitted; shopper approval required.

## Approved WebMCP tools

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

No other tool may be added without updating this contract.

## Ordinary-page-only actions

- Approve plan
- Reject plan
- Reset synthetic demo
- Trigger synthetic stale-state test
- Connect future development-store credentials

## Required behavior

- Every tool uses the authenticated page workspace.
- Read-only tools include `readOnlyHint: true`.
- Mutating tools do not claim read-only behavior.
- Tool descriptions are explicit about side effects.
- Staging creates no external effect.
- The page renders the same proposal returned to the agent.
- Approval is attributable to the signed-in page user.
- Apply requires an approved plan, matching versions, unexpired proposal, current policy, and unused idempotency key.
- Application is atomic.
- Duplicate or stale operations fail visibly and do not partially mutate state.
- The page updates after every tool call.
- The ordinary interface remains complete without WebMCP.

## Technology contract

Preserve the existing Intake Rescue stack where it saves time:

- Vinext/React
- TypeScript
- ChatGPT Sites-compatible server routes
- D1-backed per-user synthetic state
- `document.modelContext.registerTool(...)`
- Deterministic application policy
- Automated tests
- Shared page/agent state

Do not replatform unless a verified blocker prevents the product journey.

## Hackathon boundaries

- New local folder and new GitHub repository.
- Preserve the original Intake Rescue folder and repository as an untouched fallback.
- Public demo uses fictional storefront branding and synthetic orders.
- No real customer or payment data.
- No real refund, exchange fulfillment, payment, or shipping mutation.
- A Shopify development-store integration may be added only through official APIs and owner-authorized credentials.
- The project must run in ChatGPT's in-app browser.
- The public repository requires an owner-selected open-source license before submission.
- Video must be under three minutes and publicly viewable on YouTube.
- Official submission deadline: September 3, 2026 at 1:00 p.m. Pacific / 3:00 p.m. Central.
- Internal submission deadline: September 3, 2026 at 11:00 a.m. Central.

## Cut rule

No feature is allowed unless it makes the single return-and-exchange journey:

- more reliable,
- more accessible,
- more obviously WebMCP-native, or
- easier for a judge to understand.
