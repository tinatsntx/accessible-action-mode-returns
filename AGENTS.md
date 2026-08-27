# Intake Rescue repository instructions

Treat the repository documents as the durable source of truth for this project.

Before making product or implementation decisions, read:

1. `README.md` for the current project entrance and active technical gate.
2. `docs/MISSION.md` for purpose, users, boundaries, and success evidence.
3. `docs/VISION.md` for long-term direction and invariant human-control rules.

Chat records discussion and decisions; GitHub stores the current truth. When a decision changes project direction, update the relevant repository document in the same change.

For the current gate, keep the implementation to one read-only WebMCP tool named `get_queue_summary`. Do not add state-changing tools, production integrations, real patient data, or outbound actions without an explicit scope change from the owner.
