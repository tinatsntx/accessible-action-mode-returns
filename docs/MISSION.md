# Intake Rescue — Mission

## Mission statement

Help behavioral-health intake teams keep new-patient requests from disappearing in administrative gaps by identifying stalled requests, showing exactly what is missing, preparing the appropriate next action, and keeping staff in control of every state-changing step.

## Who we serve

Intake Rescue is designed first for intake coordinators, front-desk staff, office managers, and practice owners at small outpatient behavioral-health clinics.

## The problem

A person can take the difficult step of requesting care and still become lost before the appointment because registration, consent, insurance, scheduling, and follow-up are split across records and systems. Staff must inspect requests one at a time, reconstruct what happened, avoid duplicate outreach, and decide what needs a human response.

## What Intake Rescue does

Intake Rescue gives staff one recovery queue for incomplete new-patient requests. A WebMCP-capable agent can:

- Find requests stalled beyond a defined threshold.
- Read the structured administrative state of multiple requests.
- Identify the exact incomplete step for each request.
- Detect prior outreach and prevent duplicate actions.
- Stage an appropriate administrative follow-up.
- Escalate requests that require direct human attention.
- Wait for explicit staff approval before applying any outbound action.
- Record every read, proposal, approval, rejection, and state transition.

## Product principle

> **The agent organizes. Deterministic rules govern. Staff decides.**

## Hackathon proof

For OpenAI's The WebMCP Challenge on Devpost, Intake Rescue proves one complete WebMCP interaction:

> One staff member uses an agent to turn a queue of stalled new-patient requests into a classified, staged, human-approved recovery plan without opening and interpreting every record manually.

The demonstration uses only fictional clinics, synthetic requests, and simulated communications.

## Current pilot-hardening proof

The completed hackathon workflow is now being hardened as a private, synthetic-only clinic workspace. The current gate proves that authenticated users enter a server-selected clinic tenant with an explicit owner, intake-staff, or auditor role; unauthorized writes fail closed; event history follows a bounded retention rule; and operational failures can be correlated without logging request payloads or personal identifiers.

This gate does not authorize a real clinic pilot. Backup restoration, privacy review, tenant administration, and operating procedures must be independently approved and proven before any scope change involving real data.

## Current synthetic operational-readiness proof

Phase 2 proves that the complete synthetic workspace can be serialized and restored into an isolated local D1 database with exact integrity checks, that corruption is detected, and that owner-operated incident and rollback procedures are explicit. It also verifies keyboard, responsive, unsupported-WebMCP, loading, and error behavior without changing the four-tool surface or introducing real data.

The local drill is not a hosted D1 backup and establishes no production recovery point or recovery time objective. Challenge preparation may assemble evidence and judge instructions, but rules acknowledgement, public access, licensing, video publication, and submission remain owner decisions.

## Boundaries

Intake Rescue does not:

- Diagnose, screen, or clinically triage patients.
- Interpret symptoms or determine psychiatric urgency.
- Recommend treatment or medication.
- Contact a patient without explicit staff approval.
- Process real patient data in the public demonstration.
- Integrate with Tebra, payments, SMS, email, or another production system during the hackathon.
- Claim that a prepared follow-up has recovered a patient.
- Replace an electronic medical record or practice-management system.

## Evidence of success

The hackathon build succeeds when it can reliably demonstrate that:

1. The agent selects the correct WebMCP tools.
2. Read-only inspection is separated from state-changing actions.
3. Every proposed action is allowed by deterministic workflow rules.
4. Duplicate and stale actions are rejected.
5. Staff approval is required before a recovery batch is applied.
6. The normal web interface and the agent share the same visible state.
7. A synthetic inbound completion moves one request from **Stalled** to **Ready for staff review**.
