# Intake Rescue repository instructions

Treat the repository documents as the durable source of truth for this project.

Before making product or implementation decisions, read:

1. `README.md` for the current project entrance and active technical gate.
2. `docs/MISSION.md` for purpose, users, boundaries, and success evidence.
3. `docs/VISION.md` for long-term direction and invariant human-control rules.

Chat records discussion and decisions; GitHub stores the current truth. When a decision changes project direction, update the relevant repository document in the same change.

The owner expanded the active gate on 2026-08-27 to the complete synthetic recovery demonstration described in `docs/hackathon-build/`. The approved WebMCP surface is limited to `get_queue_summary`, `stage_recovery_plan`, `get_recovery_batch`, and `apply_approved_recovery_batch`. Approval, rejection, reset, and synthetic inbound completion remain ordinary-page controls only.

After completing that proof, the owner authorized Pilot Hardening Phase 1. Its current source of truth is `docs/pilot-hardening/`. Keep clinic selection and roles server-derived, keep auditor access read-only, and fail closed for any clinic data mode other than `synthetic_only`. This phase does not authorize real-data onboarding, membership administration, external integrations, or outbound communication.

Do not add production integrations, real patient data, real outbound actions, clinical inference, or a public-access change without another explicit scope change from the owner.
