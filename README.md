# Intake Rescue

Intake Rescue is a human-controlled recovery queue for stalled behavioral-health intake requests. It helps staff see what is missing, what has already happened, and which administrative step is allowed next.

The first live technical gate is intentionally narrow:

1. Load the live site in ChatGPT's in-app browser.
2. Discover the read-only WebMCP tool `get_queue_summary`.
3. Invoke the tool and receive structured synthetic queue data.
4. See the completed tool call appear in the ordinary page's **Agent activity** section.

No real patient data, outbound messages, scheduling actions, or production integrations are part of this gate.

## Start here

- [Mission](docs/MISSION.md)
- [Vision](docs/VISION.md)

These repository documents are the current source of truth. Decisions made in chat should be reflected here before they are treated as durable project direction.

## Local development

```bash
npm install
npm run dev
```

Run `npm run build` before publishing.
