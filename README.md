# Intake Rescue

Intake Rescue is a human-controlled recovery queue for stalled behavioral-health intake requests. It helps staff see what is missing, stage only policy-allowed administrative follow-up, approve or reject that work on the ordinary page, and keep an attributable record of every transition.

**Current status:** the complete synthetic recovery proof is live and verified on the private Site. All seven mission success criteria pass: ChatGPT and the ordinary page share durable D1 state, deterministic rules govern proposals, staff approves on the page, simulated actions apply once, and a synthetic inbound event completes the story.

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
- Sites D1 stores isolated synthetic workspaces, batches, actions, inbound events, and audit history under that user ID.
- Versioned deterministic policy functions decide what may be staged and applied.
- The Site and GitHub repository remain private unless the owner explicitly changes access.

## Completion criteria

The synthetic hackathon build is complete: all seven success criteria in [MISSION.md](docs/MISSION.md) pass on the deployed private Site, including stale and duplicate rejection, attributable page approval, shared page/agent state, and the final inbound transition. Production integrations, real patient data, live outreach, public access, and Devpost submission remain outside this completed proof and require separate owner action.
