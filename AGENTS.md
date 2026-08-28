# AGENTS.md

## Purpose

This file governs all coding-agent work on **Accessible Action Mode — Returns & Exchanges**.

## Source-of-truth order

Before making a product or implementation decision, read:

1. `README.md`
2. `docs/MISSION.md`
3. `docs/VISION.md`
4. `docs/PROJECT_CONTRACT.md`
5. `docs/PRD.md`
6. `docs/TOOL_CONTRACTS.md`
7. `docs/TECHNICAL_SPEC.md`
8. `docs/IMPLEMENTATION_PLAN.md`
9. `docs/ACCESSIBILITY_AND_SAFETY.md`
10. `docs/EVALUATION_PLAN.md`
11. `docs/PROVENANCE.md`
12. `docs/DECISION_LOG.md`

When chat and repository documents conflict, stop and ask the owner which should govern. Once resolved, update the repository document before treating the decision as durable.

## Operating principle

> **The agent understands. The merchant site decides what is allowed. The shopper approves.**

## Non-negotiable boundaries

- Never modify, delete, rename, repoint, or push to the existing Intake Rescue repository or local folder.
- Use only fictional storefronts, synthetic shoppers, and synthetic orders in the public hackathon build.
- Do not process a real return, exchange, refund, payment, shipping label, or merchant order without explicit owner authorization.
- Do not add a WebMCP tool that approves or rejects a plan.
- Approval and rejection are ordinary-page actions attributable to the authenticated user.
- Do not add more than the five approved WebMCP tools without an explicit scope change.
- Use `document.modelContext.registerTool(...)`, not deprecated API names.
- Target ChatGPT's in-app browser first and Chrome 149+ with WebMCP enabled second.
- Keep the normal page understandable and operable when WebMCP is unavailable.
- Do not treat `readOnlyHint` as authorization.
- Do not mark a mutating tool read-only.
- Revalidate policy, order version, plan version, approval, expiry, and idempotency before applying a mutation.
- Reject stale, duplicate, expired, unauthorized, or already-decided operations atomically.
- Never expose full payment credentials, addresses, or unnecessary personal information to a tool result.
- Do not use disability as a marketing claim unsupported by testing.
- WebMCP supplements conventional accessibility; it never replaces keyboard, screen-reader, zoom, focus, contrast, and plain-language requirements.
- Do not use third-party trademarks or copyrighted media in the public demo without permission.
- Do not create a pull request unless the owner asks for one. Prefer scoped direct commits to `main`.
- Do not make the repository, site, video, or Devpost submission public without the corresponding owner gate.
- Do not choose an open-source license for the owner unless explicitly authorized.

## Approved tool surface

1. `get_order` — read-only
2. `get_return_exchange_options` — read-only
3. `stage_resolution_plan` — creates a draft only
4. `get_resolution_plan` — read-only
5. `apply_approved_resolution` — applies an already approved, unchanged plan exactly once

UI-only actions:

- Approve plan
- Reject plan
- Reset synthetic demo
- Trigger synthetic state-change scenarios used for testing
- Any future real credential connection

## Engineering priorities

Prioritize, in order:

1. Correct WebMCP discovery and tool selection.
2. One complete end-to-end shopper journey.
3. Shared page and agent state.
4. Deterministic policy and financial calculations.
5. Human approval and exact plan review.
6. Stale-state and duplicate protection.
7. Accessibility of the ordinary interface.
8. Reproducible evaluations.
9. Deployment and submission reliability.
10. Documentation.

Do not spend time on generic frameworks, merchant dashboards, analytics, multiple storefronts, branding animation, or broad platform abstractions before the core journey passes.

## Required verification before every release

- Type checking
- Linting
- Unit tests
- Integration tests
- Production build
- WebMCP tool discovery
- Tool descriptions and schemas inspected in DevTools
- End-to-end agent journey in ChatGPT's in-app browser
- Ordinary-browser fallback
- Keyboard-only operation
- 200% zoom
- Reduced motion
- No duplicate execution
- Stale plan rejection
- No external side effects in synthetic mode
- Secret and sensitive-data scan

## Commit discipline

- Make a pivot-baseline commit before domain conversion.
- Keep commits small and named for observable behavior.
- Record major decisions in `docs/DECISION_LOG.md`.
- Record verification evidence in a durable repository document.
- Never rewrite or force-push shared history without explicit permission.
