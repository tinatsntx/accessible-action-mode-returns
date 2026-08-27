# Intake Rescue Hackathon Scope

## Problem

Behavioral-health intake staff must reconstruct incomplete requests one record at a time. A request can become administratively invisible even after a person asks for care. The demo must show that an agent can organize recovery work without making clinical judgments or contacting anyone on its own.

## User

One authenticated intake staff member working in a private ChatGPT Site with an isolated fictional workspace.

## What We Are Building

A durable synthetic recovery queue where the agent can read the queue, stage policy-allowed actions, inspect a draft, and apply a batch only after the staff member approves it on the ordinary page. The page and tools share D1 state and an attributable timeline. A UI-only inbound simulation completes the story by moving one stalled request to ready for review.

## Essential Demo Path

1. Agent reads a D1-backed queue summary.
2. Agent stages a recovery plan using an expected queue revision.
3. Staff inspects and approves the batch on the page.
4. Agent applies only the approved, unchanged batch.
5. Page shows simulated outreach and rejects repeats.
6. Staff triggers one idempotent synthetic inbound completion.
7. The request becomes **Ready for staff review** and the audit timeline explains why.

## Constraints

- Four WebMCP tools only: two reads and two controlled state changes.
- Approval, rejection, reset, and inbound simulation are UI-only.
- All records are synthetic and partitioned by authenticated Sites user ID.
- Rules are pure, versioned, explicit, and administrative only.
- No real messages, scheduling, clinical inference, production integrations, R2, or public access.
- D1 is authoritative; browser state is presentational only.

## Time And Delivery Shape

Ten implementation milestones, four grouped commits to `main`, three live private deployments, and one submission handoff. The broader product vision remains a roadmap.

## Non-Goals

- Multi-clinic tenancy or production roles
- Integration with practice-management, email, SMS, payments, or scheduling systems
- Real patient or protected health information
- Configurable rule editing
- Clinical urgency or risk assessment
- Public launch

## Success

All seven mission success criteria pass in the live ChatGPT in-app browser, including stale/duplicate rejection and the final inbound transition.
