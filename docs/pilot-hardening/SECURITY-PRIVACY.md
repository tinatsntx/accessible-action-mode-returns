# Security And Privacy Model

## Security invariants

1. Sites authenticates the visitor; application code authorizes every operation from server-derived clinic membership and role.
2. No API accepts a client-selected clinic or workspace identifier.
3. Every D1 product query includes the resolved clinic key.
4. Non-synthetic clinic mode is rejected before queue access or mutation.
5. Page-only decisions, reset, and inbound controls require an exact same-origin request plus the page-control marker.
6. All state changes preserve optimistic versions and idempotency checks; database-side mutation guards abort a complete batch when a compare-and-swap precondition changes.
7. Model output never becomes workflow policy; only current-version deterministic rules may authorize a proposed, approved, or applied action.
8. Logs exclude payloads and personal identifiers.
9. The Site and repository remain private.

## Trust boundaries

- **Sites dispatcher to server:** authenticated user headers are trusted only when delivered to the deployed private Site. Local identity overrides are accepted only on `localhost` or `127.0.0.1` in a non-production build, and actor identifiers are length/control-character bounded.
- **Browser to API:** all input is untrusted. JSON type, size, shape, lengths, versions, idempotency keys, same-origin page controls, membership, and role are validated server-side.
- **WebMCP to API:** tool arguments are untrusted workflow input. Tool annotations describe intent but do not replace authorization.
- **Server to D1:** D1 is authoritative. Clinic scope is derived before every read or write; browser state cannot select ownership.
- **Operator to deployment:** private access policy, exact source revision, migration, and deployment status must be verified before release.

## Threats addressed in Phase 1

| Threat | Control |
| --- | --- |
| Cross-clinic record access | Server-selected membership and clinic-key predicates on every domain query |
| Read-only user mutates state | Central role-capability enforcement in repository operations |
| Client invents a privileged role or clinic | Neither value is accepted from API or tool input |
| Real data enters the demo path | Persisted `data_mode` must equal `synthetic_only` |
| Cross-site page-control request | Exact same-origin validation plus non-simple page-control header |
| Oversized or ambiguous request body | JSON-only content type and 16 KiB body ceiling |
| Duplicate, stale, or racing workflow | Idempotency keys, queue/request/batch/policy versions, database-side mutation guards, and atomic D1 batches |
| Sensitive information leaks through logs | Correlation-only structured logs without actor or payload fields |
| Indefinite event-history accumulation | Per-clinic event retention sweep |
| Unbounded recovery-plan accumulation | 64 retained batches per synthetic clinic and bounded action-history reads |
| False inbound completion | Applied non-manual recovery action and applied batch required by the server transaction |
| Audit sequence collision | Atomic per-clinic sequence-range allocation |
| Framing and unnecessary browser capabilities | CSP `frame-ancestors 'none'`, `X-Frame-Options: DENY`, HSTS, no-sniff, no-referrer, and restrictive Permissions Policy |

WebMCP results are labeled as potentially untrusted content because a shared clinic batch can contain staff-entered text. React renders persisted values as escaped text.

## Known limits

- Phase 1 provisions a personal synthetic clinic and contains no membership-management surface.
- Owner and intake staff may both approve and apply; separation of duties is not claimed.
- Retention runs when a clinic is accessed, not from a scheduled background job.
- Production backup/restore, key management, formal privacy assessment, regulatory analysis, and incident response remain unproven gates.
- The synthetic demonstration is not a medical device, clinical decision system, electronic health record, or production patient-communication system.
