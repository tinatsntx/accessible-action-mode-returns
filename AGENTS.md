# Intake Rescue repository instructions

Treat the repository documents as the durable source of truth for this project.

Before making product or implementation decisions, read:

1. `README.md` for the current project entrance and active technical gate.
2. `docs/MISSION.md` for purpose, users, boundaries, and success evidence.
3. `docs/VISION.md` for long-term direction and invariant human-control rules.

Chat records discussion and decisions; GitHub stores the current truth. When a decision changes project direction, update the relevant repository document in the same change.

The owner expanded the active gate on 2026-08-27 to the complete synthetic recovery demonstration described in `docs/hackathon-build/`. The approved WebMCP surface is limited to `get_queue_summary`, `stage_recovery_plan`, `get_recovery_batch`, and `apply_approved_recovery_batch`. Approval, rejection, reset, and synthetic inbound completion remain ordinary-page controls only.

After completing that proof, the owner authorized Pilot Hardening Phase 1. Its current source of truth is `docs/pilot-hardening/`. Keep clinic selection and roles server-derived, keep auditor access read-only, and fail closed for any clinic data mode other than `synthetic_only`. This phase does not authorize real-data onboarding, membership administration, external integrations, or outbound communication.

After Phase 1, the owner authorized Phase 2 synthetic operational readiness and WebMCP Challenge preparation. Its source of truth is `docs/phase-2/`. Phase 2 may prove local isolated backup/restore, recovery and incident procedures, accessibility, failure behavior, repeatable demo evidence, and submission readiness for the current OpenAI WebMCP Challenge on Devpost. It does not authorize access to or export of the hosted D1 database, acceptance of official rules on the owner's behalf, a Devpost submission, a repository or Site access change, real data, or any new WebMCP tool.

Do not add production integrations, real patient data, real outbound actions, clinical inference, or a public-access change without another explicit scope change from the owner.
