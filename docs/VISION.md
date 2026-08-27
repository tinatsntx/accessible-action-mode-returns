# Intake Rescue — Vision

## Vision statement

> **Every person who asks for behavioral-health care remains visible until they reach a clear next step.**

## The future we are building toward

Independent behavioral-health practices should not need a large operations team or several disconnected software vendors to understand which new-patient requests are progressing and which are quietly falling out of the process.

In the intended future:

- Every request has a clear administrative state.
- Every missing step is visible and explainable.
- Routine recovery work can be prepared across an entire queue.
- Staff spends less time reconstructing records and more time handling exceptions that need a person.
- Agents operate through explicit, structured, permissioned tools rather than guessing through private interfaces.
- State-changing actions remain reviewable, reversible where appropriate, and attributable to a staff decision.
- Existing scheduling, intake, communication, and record systems can remain in place while Intake Rescue coordinates the gaps between them.

## Human outcome

The product is not successful because it sends more reminders. It is successful when fewer people who requested care become invisible inside an administrative workflow.

## Staff outcome

The product should help one intake employee answer, in seconds:

- Who is stalled?
- What is each person missing?
- What has already been tried?
- Which action is allowed next?
- Which requests require a human call or review?
- What changed after the last action?

## Product direction

The long-term product may support:

- Configurable intake-readiness rules.
- Approved scheduling and practice-management integrations.
- Draft-only and human-approved communications.
- Exception queues for incomplete or conflicting requests.
- Measured intake-completion and staff-workload outcomes.
- Reuse across independent behavioral-health practices and, later, other outpatient specialties with similar administrative abandonment.

These capabilities should be added only when they preserve the central operating model: structured agent access, deterministic workflow rules, and human authority over consequential actions.

## Post-hackathon roadmap

1. Pilot hardening: clinic tenancy, roles, retention, backup and recovery, observability, and formal security and privacy review. Phase 1 establishes tenancy and security controls; Phase 2 adds isolated synthetic recovery proof and operator runbooks. Neither phase authorizes a real-data pilot.
2. Owner-approved integrations: practice-management adapters and draft-only communication providers behind explicit activation gates.
3. Configurable, versioned policies; exception queues; intake-completion metrics; and workload reporting.
4. Carefully validated expansion to other outpatient specialties with similar administrative abandonment.

This roadmap is deliberately outside the synthetic hackathon build. It does not authorize production integrations, real data, or live outreach.

## What will not change

Even as the product expands:

- Clinical judgment stays with qualified humans.
- The agent does not infer risk from administrative data.
- The application does not silently contact, charge, schedule, cancel, or modify a request.
- Every consequential action requires an explicit policy and an attributable approval.
- The system must disclose what it knows, what it does not know, and what remains unresolved.

## North-star statement

> **No request for care disappears unnoticed.**
