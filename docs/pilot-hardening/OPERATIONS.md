# Operations And Recovery Requirements

## Data classification and retention

- The only permitted data mode is `synthetic_only`; the repository and server fail closed for any other persisted mode.
- Each clinic stores its retention window. Phase 1 provisions 30 days.
- The access-time retention sweep removes only expired audit and inbound-event history for the current clinic.
- Request, batch, and simulated-action records remain until the owner resets the synthetic workspace. A clinic may retain at most 64 recovery batches, and ordinary snapshots load actions only for the eight visible batches. Phase 1 makes no production retention claim.
- Browser storage is not authoritative.

## Observability

- D1 audit events remain the attributable product record for reads, proposals, decisions, applications, rejections, resets, and synthetic inbound events.
- Every API response includes a server-generated `X-Intake-Rescue-Request-Id` and `Cache-Control: no-store`.
- Structured server logs contain only request ID, route, operation, status, and error code. They must not contain request bodies, request details, authenticated actor IDs, display names, or email addresses.
- Unexpected errors return a generic message while the server records the correlation event.
- Per-clinic audit sequence ranges are allocated atomically. Gaps are permitted when an operation reserves a sequence and later fails; uniqueness and ordering are preserved.

## Transaction integrity

- Staging, decisions, apply, and synthetic inbound completion acquire a short-lived D1 mutation guard inside the same batch as their writes.
- A stale queue, request, batch, policy version, idempotency key, capacity check, or inbound eligibility check causes the guard constraint to abort the complete batch.
- Success audit events and inbound records therefore cannot commit when the guarded state transition loses a race.
- Synthetic inbound completion additionally requires an applied, non-manual recovery action tied to an applied batch.

## Backup and recovery gate

Phase 1 does not claim that a production backup system exists. Before real data can be authorized, the owner must approve and verify:

1. The exact D1 backup or export mechanism and its retention.
2. A restore into an isolated non-production environment.
3. A documented recovery-point objective and recovery-time objective based on the pilot's operational needs.
4. Encrypted storage, access review, restore logging, and deletion behavior for backups.
5. A successful restore drill with record-count and integrity reconciliation.

For this synthetic phase, deterministic reset and migrations are the tested recovery mechanisms. They are demonstration controls, not substitutes for production backup.

## Incident handling gate

Before a real clinic pilot, the repository must identify an owner for access incidents, suspected disclosure, data corruption, failed retention, backup failure, and unauthorized outbound behavior. The runbook must specify containment, evidence preservation, notification decision authority, recovery validation, and post-incident review.
