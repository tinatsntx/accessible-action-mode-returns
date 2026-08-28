# Build Journal

## 2026-08-27 — Build contract established

- Confirmed the durable repository mission and vision before implementation.
- The first event lookup incorrectly selected the closed **OpenAI Build Week** (`openai`). No Devpost registration or submission write occurred; the correction later in this journal supersedes that selection.
- Recorded owner scope expansion from the original read-only gate to the four-tool synthetic recovery demonstration.
- Selected autonomous execution, three live review points, four grouped direct-to-`main` commits, and no pull request.
- Kept the private Site, private repository, synthetic-only data, and no-outbound boundary invariant.
- Deepening rounds: 0. The owner supplied a decision-complete ten-milestone plan and earlier choices already fixed scope, build mode, review cadence, and wow moment.

## Decisions

- D1 is authoritative and partitioned by trusted Sites user ID; R2 remains unused.
- Approval, rejection, reset, and inbound completion are ordinary-page controls only.
- The policy engine is pure and versioned; ChatGPT never supplies free-form policy decisions.
- Apply records simulated outreach only.
- The post-hackathon vision is documented but excluded from the critical path.

## Progress

- [x] Milestone 1 — durable build truth
- [x] Milestone 2 — per-user D1 state
- [x] Milestone 3 — policy rules
- [x] Milestone 4 — server workflow
- [x] Milestone 5 — durable queue read
- [x] Milestone 6 — staging and inspection
- [x] Milestone 7 — page approval
- [x] Milestone 8 — approved application
- [x] Milestone 9 — inbound outcome and timeline
- [x] Milestone 10 — hardening and submission handoff

## 2026-08-27 — Local workflow proof

- Added five D1 tables, planned indexes, generated migration, runtime initialization, and authenticated-user workspace partitioning.
- Added the `intake-recovery-v1` pure policy with explicit rule IDs, threshold/cooldown/manual-review/ready/unsupported outcomes, and closed reminder mappings.
- Added server routes for durable reads, staging, inspection, page decisions, approved application, reset, and inbound completion.
- Added 16 passing tests: nine policy cases and seven Miniflare D1 integration cases covering isolation, cross-workspace access, stale/duplicate rejection, approval attribution, apply, reset, inbound idempotency, audit ordering, indexes, and query planning.
- Rehearsed the complete local API flow and verified duplicate apply/inbound failures.
- Discovered all four local WebMCP tools in the in-app browser and invoked read, stage, inspect, and apply. The ordinary page visibly reflected each result.
- Used the page approval control and inbound control, confirmed duplicate failures in the activity timeline, and verified the 390px layout has no page-level horizontal overflow.
- At that checkpoint, live private deployment proof remained the gate for milestones 5, 8, and 10; the next entry records its completion.

## 2026-08-27 — Live mission-complete proof

- Deployed the D1-backed recovery workspace to the owner-only Site and confirmed its custom access list still contains only the owner account.
- Discovered exactly four WebMCP tools in ChatGPT's in-app browser: `get_queue_summary`, `stage_recovery_plan`, `get_recovery_batch`, and `apply_approved_recovery_batch`.
- Ran the durable read, staged three policy-allowed actions and one blocked request, approved the draft on the ordinary page with current-user attribution, and applied the approved batch once.
- Confirmed duplicate application fails as `duplicate_batch_application` and appears as a visible `workflow_rejected` timeline event.
- Used the page-only synthetic inbound control to move `IR-1047` from **Stalled** to **Ready for staff review** and confirmed replay fails as `duplicate_inbound_event`.
- Finished with queue revision `q1-6-10-3`: two stalled, two ready, two waiting, and twenty durable activity events in the clean screenshot rehearsal.
- Verified the page at a 390px viewport with no page-level horizontal overflow; the queue table retains its own horizontal scroll region.
- Hardened the deployable dependency graph to zero production audit findings. The full development audit has four moderate transitive findings in `drizzle-kit`'s legacy `esbuild` loader; npm offers only a breaking downgrade, so it was not forced into the validated toolchain.
- Passed TypeScript, ESLint, the production build, nine policy tests, and seven D1 integration tests after the dependency updates.
- Saved staged, approved, and recovered-state screenshots plus the demo and verification handoff documents.
- The official Devpost draft remains intentionally uncreated because rules have not been acknowledged. No submission write occurred.

## 2026-08-27 — Phase 2 synthetic operational readiness authorized

- Corrected the current event target to OpenAI's **The WebMCP Challenge** (`webmcp`) on Devpost. Live official data reports submissions open through September 3, 2026 at 1:00 p.m. Pacific Time; the authenticated participant is registered and has not submitted.
- Verified that Intake Rescue's first commit is dated August 26, 2026, inside the August 25–September 3 submission period, so the challenge project is new rather than a pre-existing-project extension.
- Kept the official Devpost draft blocked until the owner acknowledges the rules. Public repository licensing and visibility, judge access, public YouTube publication, and final submission remain separate owner gates.
- Preserved the owner-only Site, private repository, four-tool WebMCP surface, page-only human controls, synthetic-only data, and no-outbound boundary.
- Added a local-only logical D1 backup/restore drill that materializes a versioned JSON snapshot, restores into a separate migrated database, verifies exact content and schema digests, checks tenant row isolation, and proves corruption detection.
- Added operator-owned incident, rollback, recovery, accessibility, and repeatable-demo gates without claiming a production backup or real-pilot readiness.
- Recorded the live WebMCP Challenge dates, deliverables, judging criteria, evidence inventory, and seven explicit owner gates in `docs/phase-2/CHALLENGE-READINESS.md`.

## 2026-08-27 — Phase 2 private release proof

- Passed 31 tests across five files, TypeScript, ESLint, the production build, a zero-finding production dependency audit, whitespace validation, and sensitive-pattern scans.
- Repeated the isolated D1 logical backup and restore: the 8,733-byte snapshot restored with an exact digest match, tenant row isolation, six zero-count logical integrity checks on both databases, and a detected tamper negative control.
- Pushed validated commit `bd44162305c5ef9dac64e62752a4c9660c29662d` directly to GitHub `main`; the remote SHA matched. No GitHub Actions workflow is configured for this repository.
- Deployed Sites version 7 to the existing owner-only Site. Access remained one owner account with no groups, editors, or external visitors.
- Confirmed unauthenticated and forged-identity `/api/workspace` requests both return `401`.
- In ChatGPT's in-app browser, discovered exactly the four approved WebMCP tools, invoked read-only `get_queue_summary`, received queue revision `q1-6-10-3`, and watched the ordinary activity timeline advance from 22 to 23 events with the same tool name and revision.
- Verified no page-level overflow at a 390px-class viewport, keyboard-focusable skip/table landmarks, and reduced-motion removal of smooth scrolling and button transitions.
- Left the Site and repository private. Official rules acknowledgement, an open-source license, repository visibility, judge access, video publication, and Devpost submission remain owner-gated.

## 2026-08-27 — Official WebMCP Challenge rules acknowledged

- Presented the live Devpost eligibility, dates, deliverables, judging criteria, originality, testing, and submission restrictions for **The WebMCP Challenge**.
- The owner replied with the exact required `yes`, so `.devpost-hackathon-state.json` now records `rules_acknowledged: true` and advances to the Resources stage.
- This acknowledgement does not authorize selecting a license, changing repository or Site access, publishing a video, creating a Devpost project, or submitting an entry.
