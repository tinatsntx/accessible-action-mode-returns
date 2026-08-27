# Repeatable Demo Rehearsal

## Starting state

- Use the owner-only Site in ChatGPT's in-app browser.
- Confirm the page identifies the clinic role and reports four WebMCP tools ready.
- Use the page-only reset control to restore six deterministic fictional requests.

## Three-minute path

1. Call `get_queue_summary`; show structured counts and the new activity event.
2. Call `stage_recovery_plan` with the returned queue revision; show rule IDs, previews, and the blocked request.
3. Call `get_recovery_batch`; show captured versions and read-only inspection.
4. Approve on the ordinary page; point out that no approval tool exists.
5. Call `apply_approved_recovery_batch`; show simulated actions, then repeat to demonstrate duplicate rejection.
6. Use the page-only inbound control; show one request move to **Ready for staff review**, then replay to demonstrate idempotency.

## Recovery branches

- **Stale revision:** call `get_queue_summary` again and use the returned revision.
- **Stale batch:** inspect the batch again and use its current version.
- **Already applied:** reset from the page and restart; do not create a second apply path.
- **WebMCP unavailable:** continue ordinary-page review only and explain that tool invocation requires ChatGPT's in-app browser.
- **Load error:** use **Try again** once. If it persists, stop the demo and use the incident runbook.

## Completion evidence

Record the deployed Site version and Git SHA, queue revision, four discovered tool names, structured read result, activity count before and after the read, access-policy counts, and edge authentication results.
