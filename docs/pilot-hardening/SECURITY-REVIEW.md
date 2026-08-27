# Pilot Hardening Security Review

## Result

The 2026-08-27 Standard Codex Security review completed with **0 reportable findings** after remediation and parent validation.

- Scan ID: `c2835050-0477-4bfc-ac51-bc6e325a4b46`
- Source inventory reviewed: 58 files
- Independent reviews: baseline, architecture, authorization/business logic, and browser/API
- Final severity counts: none
- Dependency audit: 0 production vulnerabilities

The scan began before the remediation edits, so the generated workbench report records that the working tree changed during the scan. Every candidate was preserved, validated against the resulting source, and either remediated or rejected with counterevidence before the final zero-finding report was sealed.

## Remediations completed during review

- Disabled localhost identity fallback in production, bounded actor identifiers, and prevented latent owner membership creation for an existing orphaned clinic.
- Confirmed the private Site edge returns `401` even when an unauthenticated caller supplies a forged `oai-authenticated-user-id` header.
- Added database-side mutation guards so a stale or losing stage, decision, apply, or inbound operation aborts its complete D1 batch.
- Replaced `MAX(sequence) + 1` audit allocation with atomic per-clinic sequence-range allocation.
- Required current policy versions at approval and apply.
- Required an applied, non-manual recovery action before synthetic inbound completion.
- Reserved the reset idempotency namespace from inbound events.
- Streamed request bodies through the 16 KiB ceiling instead of buffering an unbounded body first.
- Limited each synthetic clinic to 64 retained recovery batches and limited ordinary action reads to the eight visible batches.
- Removed raw audit-write errors, raw malformed identifiers, and error messages from rejection logging.
- Marked all WebMCP results as potentially untrusted content.
- Added CSP anti-framing, `X-Frame-Options: DENY`, HSTS, no-sniff, no-referrer, and a restrictive Permissions Policy.

## Validation evidence

- 31 tests pass, including concurrent inbound and concurrent audit-sequence tests.
- TypeScript, ESLint, Vinext production build, migration generation/inspection, `git diff --check`, and the production dependency audit pass.
- Local HTML and API responses include the configured security headers.
- The private edge rejects unauthenticated requests with and without a forged identity header.

## Release verification

Application commit `3dfc1ef87e5ad55f726bf4270edc7434f3c97030` was pushed to GitHub `main` and deployed as private Sites version 5 on 2026-08-27. After deployment:

- The access policy remained owner-only with one owner, no groups, no editors, and no external visitors.
- Unauthenticated `/api/workspace` requests returned `401`, including a request with a forged `oai-authenticated-user-id` header.
- The in-app browser discovered exactly `get_queue_summary`, `stage_recovery_plan`, `get_recovery_batch`, and `apply_approved_recovery_batch`.
- Calling `get_queue_summary` returned the durable queue revision, structured summary and requests, `generatedAt`, and `readOnly: true`.
- The ordinary page immediately recorded that invocation as the newest `Agent read the recovery queue` activity event.

The append-only `workflow_rejected` event created after an auditor attempts a write is intentional security logging, not workflow permission. It changes no request, batch, action, or inbound state and remains governed by per-clinic event retention.

## Remaining scope gates

This review does not authorize real data or a real clinic pilot. Production backup/restore, formal privacy and regulatory review, membership administration, incident operations, approved integrations, and any live outbound action remain separate owner-gated work.
