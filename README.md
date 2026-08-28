# Intake Rescue

Intake Rescue is a human-controlled recovery queue for stalled behavioral-health intake requests. It helps staff see what is missing, stage only policy-allowed administrative follow-up, approve or reject that work on the ordinary page, and keep an attributable record of every transition.

**Current status:** the complete synthetic recovery proof and **Pilot Hardening Phase 1** are live and verified on the private Site. **Phase 2 synthetic operational readiness and WebMCP Challenge preparation** are now active: isolated logical backup/restore proof, recovery and incident runbooks, accessibility/failure-state validation, repeatable demo evidence, and an owner-gated submission handoff. Real data, real clinic onboarding, external integrations, outbound communication, public access, and new WebMCP tools remain outside scope.

## Demo flow

1. Open the private Site in ChatGPT's in-app browser.
2. Ask the agent to run `get_queue_summary`.
3. Ask it to run `stage_recovery_plan` for the current queue revision.
4. Inspect the draft on the ordinary page and approve or reject it there.
5. Ask the agent to run `apply_approved_recovery_batch`.
6. Use the page's synthetic inbound control and watch one request move from **Stalled** to **Ready for staff review**.

Every record is fictional. Applying a batch records simulated outreach only; it never sends a message or changes a production system.

## Start here

- [Mission](docs/MISSION.md)
- [Vision](docs/VISION.md)
- [Hackathon scope](docs/hackathon-build/scope.md)
- [Product requirements](docs/hackathon-build/prd.md)
- [Technical specification](docs/hackathon-build/spec.md)
- [Build checklist](docs/hackathon-build/checklist.md)
- [Demo guide and three-minute story](docs/hackathon-build/DEMO.md)
- [Verification record](docs/hackathon-build/VERIFICATION.md)
- [Pilot Hardening scope](docs/pilot-hardening/SCOPE.md)
- [Security and privacy model](docs/pilot-hardening/SECURITY-PRIVACY.md)
- [Pilot Hardening security review](docs/pilot-hardening/SECURITY-REVIEW.md)
- [Operations and recovery requirements](docs/pilot-hardening/OPERATIONS.md)
- [Phase 2 scope](docs/phase-2/SCOPE.md)
- [Backup and restore drill](docs/phase-2/BACKUP-RESTORE.md)
- [Incident response runbook](docs/phase-2/INCIDENT-RUNBOOK.md)
- [Rollback runbook](docs/phase-2/ROLLBACK.md)
- [Demo rehearsal](docs/phase-2/DEMO-REHEARSAL.md)
- [Accessibility and failure-state checks](docs/phase-2/ACCESSIBILITY.md)
- [WebMCP Challenge readiness](docs/phase-2/CHALLENGE-READINESS.md)
- [Phase 2 verification](docs/phase-2/VERIFICATION.md)
- [Complete LLM thread handoff](docs/LLM-HANDOFF-2026-08-27.md)

These repository documents are the current source of truth. Decisions made in chat should be reflected here before they are treated as durable project direction.

## Local development

```bash
npm install
npm run dev
```

Run `npm run build` before publishing.

Run `npm run backup:drill` to create a local, ignored synthetic backup plus its restore report under `outputs/`. The drill never connects to the hosted Site or its D1 database.

## How AI and Codex are used

- ChatGPT invokes four explicit page-registered WebMCP tools; it reads structured results and never supplies policy decisions or staff approval.
- Deterministic application code decides every allowed, blocked, stale, duplicate, and ready transition.
- Codex translated the durable mission into the repository architecture, D1 migrations, tests, private deployments, security remediations, recovery proof, and live browser verification.
- GPT-5.6 and Codex were used to implement, challenge, test, and document the workflow. The resulting application—not model prose—remains the authority for state and policy.

## Architecture

- Vinext/React renders the ordinary staff workspace and registers the four WebMCP tools.
- Server routes read the authenticated ChatGPT user only from trusted Sites headers.
- Server-derived clinic membership maps that identity to a D1 tenant and one of three roles: owner, intake staff, or read-only auditor.
- Sites D1 stores isolated synthetic clinic workspaces, batches, actions, inbound events, and audit history under the clinic ID.
- Versioned deterministic policy functions decide what may be staged and applied; approval and apply both reject drafts from an older policy version.
- Atomic mutation guards prevent stale compare-and-swap operations from committing derived actions or success events, and an atomic per-clinic counter orders audit events.
- Each synthetic clinic is capped at 64 retained recovery batches; ordinary snapshots read actions only for the eight visible batches.
- The Site and GitHub repository remain private unless the owner explicitly changes access.

## Completion criteria

The synthetic hackathon build and Pilot Hardening Phase 1 are complete. Phase 2 completes only when the isolated serialized restore matches the source exactly, corruption is detected, recovery and incident procedures are documented, accessibility and responsive checks pass, and the exact private deployment again preserves the four-tool WebMCP surface. The active target is OpenAI's **The WebMCP Challenge** on Devpost, with submissions open until September 3, 2026 at 1:00 p.m. Pacific Time. The project was created during the submission period; its first commit is dated August 26, 2026. A Devpost draft, public repository with a visible open-source license, judge-accessible live app, public YouTube demo, and final submission remain explicit owner gates. Production integrations, real patient data, and live outreach remain outside scope.
