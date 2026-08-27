# Build Checklist

## Build Preferences

- **Build mode:** Autonomous
- **Comprehension checks:** N/A
- **Git:** Four grouped direct-to-`main` commits; no pull request
- **Verification:** Yes — live pauses after items 5, 8, and 10
- **Check-in cadence:** Milestone-driven
- **Wow moment:** Recover the queue while staff visibly retains approval authority

## Checklist

- [x] **1. Establish durable build truth**
  Spec ref: `spec.md > Overview`
  What to build: Initialize hackathon state; add scope, PRD, spec, checklist, and journal; update repository entrance and product direction.
  Acceptance: A fresh Codex task can reconstruct the exact build and boundaries from repository files.
  Verify: Review links, hackathon state, and current Git diff.

- [x] **2. Add per-user durable demo state**
  Spec ref: `spec.md > Data Model`
  What to build: Add the Sites D1 `DB` binding, Drizzle schema/migration, workspace partitioning, and deterministic seed/reset data.
  Acceptance: Two authenticated identities receive isolated six-request synthetic workspaces; R2 remains unused.
  Verify: Generate/inspect migration and exercise isolated local D1 reads.

- [x] **3. Implement deterministic recovery rules**
  Spec ref: `spec.md > Policy Rules`
  What to build: Pure versioned policy functions for thresholds, cooldowns, reminders, manual escalation, ready/no-action, and unsupported steps.
  Acceptance: Every seed has an explicit rule ID, rationale, allowed action, or blocked reason; no clinical inference exists.
  Verify: Run the complete policy matrix test.

- [x] **4. Create server workflow and safety layer**
  Spec ref: `spec.md > Workflow Service`
  What to build: Trusted identity, workspace-scoped repository, queue/batch/action/audit/inbound services, version checks, idempotency, and structured errors.
  Acceptance: Missing identity, cross-workspace IDs, stale versions, duplicates, and unsupported transitions fail without partial writes.
  Verify: Run workflow/API tests and inspect prepared queries for workspace predicates.

- [x] **5. Move the durable queue read to D1**
  Spec ref: `spec.md > WebMCP Contracts`
  What to build: Make `get_queue_summary` call the audited server read and update the ordinary page from the returned snapshot.
  Acceptance: The live tool returns the required shape, keeps its read-only annotation, persists an audit event, and visibly updates the page.
  Verify: Build, deploy privately, and repeat the in-app-browser WebMCP proof.

- [x] **6. Add recovery-plan staging and inspection**
  Spec ref: `spec.md > API Contracts`
  What to build: Register `stage_recovery_plan` and `get_recovery_batch`; store drafts with allowed/blocked rules and captured versions; render the review panel.
  Acceptance: Staging changes draft state only, and the page immediately explains every proposal or block.
  Verify: Stage the seeded queue, inspect the structured batch, and confirm no applied actions exist.

- [x] **7. Require attributable page approval**
  Spec ref: `spec.md > Identity Boundary`
  What to build: Accessible UI-only approval/rejection controls with version revalidation, actor attribution, timestamps, and optional rejection reason.
  Acceptance: No WebMCP approval tool exists; already-decided and stale decisions fail visibly.
  Verify: Approve once, attempt a second decision, and inspect the audit timeline.

- [x] **8. Apply only approved simulated actions**
  Spec ref: `spec.md > Policy Engine`
  What to build: Register `apply_approved_recovery_batch`; revalidate approval, request versions, policy, and idempotency; record simulated actions atomically.
  Acceptance: Unapproved/stale/duplicate/disallowed calls fail; approved unchanged actions apply once and appear on the page.
  Verify: Live demo stage → page approval → agent apply → visible state, then repeat apply for duplicate proof.

- [x] **9. Complete the recovery story and timeline**
  Spec ref: `spec.md > Client Workspace And WebMCP`
  What to build: UI-only deterministic reset and inbound completion, expandable request history, durable activity timeline, and all loading/empty/error states.
  Acceptance: One unique inbound event moves a stalled request to ready for staff review; every relevant event is explainable and repeat events fail.
  Verify: Reset, run the full story, complete inbound once, repeat it, and inspect queue/history/timeline.

- [x] **10. Harden, deploy, and prepare Devpost handoff**
  Spec ref: `spec.md > Demo And Submission Flow`
  What to build: Responsive/keyboard polish, tests/lint/build/migration/security scans, final private deployment, Git/Sites verification, screenshots, demo script, and submission notes.
  Acceptance: All seven mission success criteria pass live; repository and Site remain private; materials are ready for owner-led submission.
  Verify: Run the full validation suite and in-app-browser acceptance scenario; confirm remote SHA and deployed revision.
