# Codex Kickoff Prompt

Paste the following into one new primary Codex development thread.

---

You are the primary implementation agent for a new OpenAI WebMCP Challenge project:

# Accessible Action Mode — Returns & Exchanges

## Goal

Create a new local project and GitHub repository by safely reusing entrant-owned infrastructure from Intake Rescue, then convert it into an accessibility-first WebMCP return-and-exchange experience.

The product must prove one interaction:

> A shopper describes a conditional multi-item return and exchange request once. The merchant page exposes authoritative WebMCP tools. The agent stages one exact plan. The shopper approves it on the ordinary page. The approved unchanged plan applies exactly once. Duplicate or stale application is rejected.

## Paths

Existing source project—READ ONLY:

```text
C:\Users\mstin\OneDrive\Documents\03 - Personal\Intake Rescue
```

New project folder to create:

```text
C:\Users\mstin\OneDrive\Documents\03 - Personal\Accessible Action Mode - Returns and Exchanges
```

Target GitHub repository:

```text
tinatsntx/accessible-action-mode-returns
```

The owner has a starter documentation pack named:

```text
accessible-action-mode-returns-starter-pack.zip
```

Use the attached pack from this thread or ask the owner for its local path if you cannot access it. Do not invent missing file contents.

## Critical safety rules

- Do not modify, delete, rename, repoint, commit to, or push to Intake Rescue.
- Before copying anything, verify Intake Rescue's path, `git status`, current branch, commit, and remotes.
- Create a separate folder without hard links.
- Preserve commit history for transparency.
- Rename the copied old remote so an accidental push to Intake Rescue is impossible.
- Create the new GitHub repository private.
- Do not make the repo or site public without owner approval.
- Do not select an open-source license without owner approval.
- Do not use real shopper data or process a real return/refund/exchange.
- Do not create an approval WebMCP tool.
- Use `document.modelContext.registerTool(...)`.
- Target ChatGPT's in-app browser first.
- Keep the ordinary page fully usable without WebMCP.
- Use direct scoped commits to `main`; do not create pull requests unless asked.
- Do not stop after writing a plan. Execute the setup and vertical slice unless an owner gate or actual blocker is reached.

## Phase 0 — Verify and create

1. Inspect Intake Rescue:
   - path
   - clean/dirty status
   - branch
   - HEAD commit
   - remotes
   - Node and package versions
2. Create the new local folder by cloning/copying Intake Rescue without hard links and preserving history.
3. Rename the inherited `origin` remote to `intake-rescue-source` or remove push capability.
4. Extract/copy the starter documentation into the new project.
5. Read these files in order:
   - `README.md`
   - `docs/MISSION.md`
   - `docs/VISION.md`
   - `AGENTS.md`
   - `docs/PROJECT_CONTRACT.md`
   - `docs/PRD.md`
   - `docs/TOOL_CONTRACTS.md`
   - `docs/TECHNICAL_SPEC.md`
   - `docs/IMPLEMENTATION_PLAN.md`
   - `docs/ACCESSIBILITY_AND_SAFETY.md`
   - `docs/EVALUATION_PLAN.md`
   - `docs/PROVENANCE.md`
   - `docs/DECISION_LOG.md`
6. Confirm there are no contradictions.
7. Create a pivot-baseline commit before product conversion.
8. Verify `gh auth status`.
9. Check whether `tinatsntx/accessible-action-mode-returns` already exists.
10. If it does not exist, create it private and set it as the new `origin`.
11. Push the pivot baseline to the new repository only.
12. Report the source commit, new baseline commit, local path, and new remote.

## Phase 1 — Complete the 24-hour vertical slice

Preserve the existing stack unless a verified blocker requires a change.

Replace the healthcare domain with:

- One fictional storefront
- One authenticated synthetic order
- Three delivered items
- Deterministic return and exchange policy
- One accessible shopper review page

Implement exactly these WebMCP tools:

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

Do not add more tools.

Demo request:

> Return the blue jacket. Exchange the running shoes for size 9 only if there is no additional cost; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.

Expected plan:

```text
Blue jacket → $74 refund
Running shoes → exchange for size 9
Coffee maker → keep
Return method → free QR drop-off
Total refund → $74
Additional cost → $0
Status → staged, not submitted
```

Required behavior:

- Read current order and options.
- Stage plan without external effect.
- Update ordinary page from same state.
- Approve only on ordinary page.
- Block apply before approval.
- Apply an approved unchanged plan exactly once.
- Reject duplicate apply.
- Reject stale order/plan.
- Record audit history.
- Keep ordinary page usable without agent.
- Use only synthetic and simulated effects.

## Phase 2 — Verify live

1. Run typecheck, lint, tests, and production build.
2. Deploy owner-only/private to a new Site.
3. Verify tool discovery and execution in ChatGPT's in-app browser.
4. Verify Chrome 149+ path if available.
5. Verify keyboard-only and 200% zoom.
6. Record a rough under-three-minute proof.
7. Update repository verification evidence.
8. Do not publish anything without owner approval.

## Owner gates

Stop and ask before:

- Selecting or adding a license
- Making GitHub public
- Making the Site judge/public accessible
- Using Shopify credentials
- Performing any real external mutation
- Publishing YouTube
- Submitting to Devpost
- Modifying Intake Rescue

## Scope discipline

Do not build:

- Full storefront
- Product search
- Cart
- Checkout
- Merchant dashboard
- Analytics
- Multiple stores
- Generic WebMCP framework
- Generic accessibility platform
- Real payment/refund processing
- Shipping-label purchasing
- Fraud detection
- Customer-service chatbot

## Definition of first success

```text
Live new page
→ ChatGPT discovers five tools
→ reads authenticated synthetic order
→ reads authoritative options
→ stages exact conditional plan
→ ordinary page shows it
→ owner approves on page
→ agent applies it once
→ duplicate call fails
```

At the end of the first implementation pass, provide:

- What was created
- Exact commits
- Test results
- Live/private URL
- WebMCP proof
- Remaining blockers
- Owner gates awaiting approval

Begin now.
