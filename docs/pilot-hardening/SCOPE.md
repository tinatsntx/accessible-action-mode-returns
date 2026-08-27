# Pilot Hardening Phase 1

## Objective

Harden the completed Intake Rescue demonstration as an explicit, private, synthetic-only clinic workspace without changing its four-tool WebMCP surface or its human-control model.

## Active gate

Phase 1 succeeds when:

1. Every request resolves the authenticated ChatGPT actor to a server-selected clinic membership; the client never supplies a clinic ID.
2. Existing owner data remains in its current D1 workspace while that workspace becomes an explicit clinic tenant.
3. The server enforces three roles: `owner`, `intake_staff`, and read-only `auditor`.
4. Only owners can reset the demo; owners and intake staff can stage, decide, apply, and record synthetic inbound completion; auditors can read only.
5. Any clinic data mode other than `synthetic_only` fails closed.
6. Audit and inbound-event history older than the clinic retention window is removed only inside that clinic.
7. API responses carry server-generated correlation IDs and security headers; structured logs exclude actor IDs, email addresses, and request payloads.
8. The D1 migration, role/tenant/retention tests, type-check, lint, build, and production dependency audit pass.
9. A standard security review has no unresolved high or critical finding.
10. The private deployed Site still exposes exactly the four approved WebMCP tools and the original recovery demonstration remains usable.

The implementation also enforces a 64-batch synthetic-clinic capacity, bounds ordinary action-history reads to the eight visible batches, rejects drafts created under an older policy version, and permits synthetic inbound completion only after an applied non-manual recovery action.

## Role matrix

| Capability | Owner | Intake staff | Auditor |
| --- | --- | --- | --- |
| Read queue, batch, and activity | Yes | Yes | Yes |
| Stage a recovery plan | Yes | Yes | No |
| Approve or reject on the page | Yes | Yes | No |
| Apply an approved simulated batch | Yes | Yes | No |
| Record synthetic inbound completion | Yes | Yes | No |
| Reset the synthetic clinic | Yes | No | No |

## Excluded

- Real patient or clinic data
- Membership invitations or tenant-administration UI
- Clinical inference or urgency classification
- Email, SMS, scheduling, payments, or practice-management integrations
- Real outbound actions
- Public access
- A claim that Phase 1 is HIPAA-ready or production-ready

Any excluded capability requires an explicit owner scope change and a corresponding repository-document update before implementation.
