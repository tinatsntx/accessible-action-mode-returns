# Product Requirements Document

## Product Summary

Intake Rescue is a private, synthetic recovery workspace that lets an authenticated intake staff member use a WebMCP-capable agent to organize stalled requests while deterministic rules and attributable page approval retain control of every state-changing step.

## Target User

The primary user is an intake coordinator, front-desk employee, office manager, or practice owner at a small outpatient behavioral-health clinic. The hackathon reviewer acts as one such staff member in a fictional workspace.

## Core User Journey

The user opens a queue that already contains six fictional requests. The agent reads and explains the stalled work, stages a recovery batch, and the page immediately shows previews, allowed rules, and blocked records. The user approves or rejects the batch on the page. The agent can apply an approved batch exactly once. The page records simulated outreach and every decision. A synthetic inbound event then completes one request and visibly moves it to ready for staff review.

## Epics And User Stories

### Epic 1: Trustworthy Queue Visibility

- As intake staff, I want the agent and page to read the same durable queue so that I do not reconcile two different stories.

Acceptance criteria:

- `get_queue_summary` returns `queueRevision`, `summary`, `requests`, `generatedAt`, and `readOnly: true`.
- The tool is annotated read-only and persists a completed audit event.
- The ordinary page refreshes from the same server result and visibly records the call.
- Every record belongs to the authenticated user's workspace.

### Epic 2: Explainable Recovery Staging

- As intake staff, I want the agent to stage only deterministic administrative actions so that every proposal has an inspectable reason.

Acceptance criteria:

- `stage_recovery_plan` requires the current queue revision and accepts an optional request subset.
- A draft contains allowed actions, blocked requests, previews, rule IDs, rationale, and captured request versions.
- Cooldowns, manual escalation, already-ready requests, and unsupported steps are explicit blocked or escalated outcomes.
- Staging never sends or claims to send anything.

### Epic 3: Human Approval

- As intake staff, I want approval to happen on the normal page so that an agent cannot approve its own work.

Acceptance criteria:

- The page exposes accessible approve and reject controls for a staged batch.
- Approval records the trusted approver ID, batch version, timestamp, and decision.
- Rejection may include a reason.
- Already-decided and stale batches are rejected visibly.

### Epic 4: Safe Simulated Application

- As intake staff, I want approved actions to apply exactly once so that stale or duplicate agent calls cannot repeat recovery work.

Acceptance criteria:

- `apply_approved_recovery_batch` requires an approved batch and expected batch version.
- The server re-evaluates policy and captured request versions before committing.
- An unapproved, rejected, stale, disallowed, cross-workspace, or duplicate application fails without partial writes.
- A successful apply records simulated actions and audit events, with no external communication.

### Epic 5: Visible Recovery Outcome

- As intake staff, I want to simulate one inbound completion so that the demo ends with a person moving forward rather than with outreach alone.

Acceptance criteria:

- An authenticated UI-only control creates a unique synthetic inbound event.
- The event idempotently moves one eligible request from **Stalled** to **Ready for staff review**.
- A repeat event is rejected and no second transition occurs.
- Request history and the global timeline show reads, staging, decisions, application, inbound completion, reset, and rejected attempts.

### Epic 6: Rehearsable Demo Workspace

- As a reviewer, I want an isolated resettable workspace so that I can replay the full story without seeing another user's actions.

Acceptance criteria:

- First load deterministically seeds only the authenticated user's workspace.
- Reset is UI-only, attributed, and restores the known six-request state.
- Empty, loading, error, and unsupported-WebMCP states remain understandable.
- Keyboard and responsive layouts preserve every consequential control.

## Edge Cases

- Missing authenticated identity returns 401 and never creates a workspace.
- An expected queue or batch version that differs by one is rejected.
- A batch with no allowed actions remains inspectable but cannot be approved or applied.
- A user cannot read or mutate a batch from another workspace even with its ID.
- A network retry reuses an idempotency key and receives a duplicate result, not a second action.
- Unsupported WebMCP leaves the ordinary page fully usable and explains how to open the correct browser.
- An apply failure produces no partial request, action, batch, or audit update.

## What We Are Building

The six epics above constitute the full hackathon proof. The delivery includes code, migrations, automated tests, private deployment, live WebMCP verification, screenshots, and a three-minute demo script.

## What We Would Add With More Time

Clinic tenancy, formal roles, configurable rule versions, approved adapters, draft-only communication providers, retention/backup controls, observability, privacy review, exception metrics, and carefully validated specialty expansion.

## Submission Proof Points

- The ordinary page and agent visibly share one D1 state.
- Deterministic rule IDs appear beside every staged action or blocked request.
- Approval cannot be performed by a WebMCP tool.
- A duplicate apply and a stale request fail visibly.
- The final inbound event changes a stalled request to ready for staff review.
- The repository documents explain the mission, architecture, safety boundary, verification, and reproducible demo.
