# Intake Rescue

Intake Rescue is a human-controlled recovery queue for stalled behavioral-health intake requests. It helps staff see what is missing, stage only policy-allowed administrative follow-up, approve or reject that work on the ordinary page, and keep an attributable record of every transition.

**Current status:** the complete synthetic recovery proof and **Pilot Hardening Phase 1** are live and verified on the private Site. The hardened synthetic workspace now has explicit clinic tenancy, server-derived staff roles, bounded event retention, request correlation, transactional race guards, and documented recovery/security requirements. Real data, real clinic onboarding, external integrations, and outbound communication remain outside scope.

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

These repository documents are the current source of truth. Decisions made in chat should be reflected here before they are treated as durable project direction.

## Local development

```bash
npm install
npm run dev
```

Run `npm run build` before publishing.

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

The synthetic hackathon build and Pilot Hardening Phase 1 are complete. The role matrix and tenant isolation pass in D1, non-synthetic clinic mode fails closed, bounded event retention and request correlation are verified, the standard security review has no reportable findings, and the private deployment preserves the four-tool WebMCP surface. Production integrations, real patient data, live outreach, public access, and Devpost submission remain outside scope and require separate owner action.
