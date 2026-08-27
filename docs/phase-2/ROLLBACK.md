# Private Site Rollback Runbook

## Preconditions

- The owner has identified the last known-good Git SHA and saved Sites version.
- GitHub and Sites access are still private and owner-only.
- The rollback does not require reversing or deleting D1 data.

## Application rollback

1. Pause state-changing demonstration actions.
2. Record the current and target Git SHAs and Sites version numbers.
3. Verify the target version was built from the intended SHA and previously passed the four-tool acceptance path.
4. Deploy that saved version through the owner-only Sites flow. Do not change access while rolling back.
5. Confirm the Site is active, contains exactly one owner and no groups, editors, or external visitors.
6. Confirm unauthenticated and forged-identity requests to `/api/workspace` return `401`.
7. In the in-app browser, discover exactly the approved four tools, call `get_queue_summary`, and verify the activity timeline records the call.

## Database boundary

Migrations are forward-only in this phase. Do not drop tables, rewrite hosted records, or run a reverse migration as part of an application rollback. If a schema defect affects hosted D1, stop and require a separately reviewed forward repair or an owner-approved platform restore plan.

## Exit criteria

The rollback is complete only when access, authentication, WebMCP discovery, structured read output, and visible page synchronization pass. Record the evidence and the reason for rollback in the build journal.
