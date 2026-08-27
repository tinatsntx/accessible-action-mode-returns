# Synthetic Incident Response Runbook

## Scope

This runbook covers the private synthetic Site. The owner remains the decision authority. No step authorizes public access, real data, external notification, destructive deletion, or outbound communication.

## Triggers

- unexpected access or a changed Site access policy;
- suspected real or identifying data in the synthetic workspace;
- cross-clinic data visibility;
- duplicate or partial workflow writes;
- failed retention, restore, migration, or deployment;
- a WebMCP tool outside the approved four-tool list;
- any action that appears to contact an external system.

## Response

1. **Contain.** Stop the demonstration and avoid further state-changing actions. If access or data exposure is suspected, the owner decides whether to suspend the Site or remove access; automation must not make that consequential change.
2. **Preserve evidence.** Record the time, Site version, Git SHA, request correlation IDs, visible error codes, and relevant audit sequence numbers. Do not copy payloads or personal identifiers into logs or tickets.
3. **Classify.** Confirm whether all affected records are synthetic. If any real or identifying data may be present, stop this runbook and escalate to the owner for privacy/legal handling before viewing, exporting, notifying, or deleting.
4. **Diagnose safely.** Reproduce only with synthetic data in an isolated environment. Compare migrations, tenant predicates, role capabilities, policy version, idempotency keys, and mutation guards.
5. **Recover.** Follow the rollback runbook for application defects. Use the local backup/restore drill only as synthetic evidence; it is not a live recovery mechanism.
6. **Validate.** Require the full automated suite, private access check, unauthenticated and forged-header `401` checks, exact four-tool discovery, and a visible read-tool activity event.
7. **Review.** Document root cause, affected synthetic records, containment, validation, and any new prevention control before resuming the demonstration.

## Severity guide

- **Critical:** real-data suspicion, public/shared access, external action, or cross-clinic disclosure. Stop and escalate to the owner immediately.
- **High:** authorization bypass, partial write, mutation race, or backup integrity failure. Stop state changes until corrected and revalidated.
- **Moderate:** one workflow unavailable with safe failure and no boundary breach. Preserve evidence and repair before the next demonstration.
- **Low:** cosmetic or documentation defect with no workflow or access effect. Track and repair in the normal release flow.
