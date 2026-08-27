# Phase 2 Verification

Verified locally on 2026-08-27 against deterministic synthetic data. Final private deployment and live in-app-browser checks remain pending.

## Isolated backup and restore

`npm run backup:drill` completed successfully without connecting to the hosted Site or D1 database.

| Evidence | Result |
| --- | --- |
| Backup format | `intake-rescue-synthetic-logical-backup` version 1 |
| Migrations applied | 4 |
| Durable tables serialized | 8 |
| Serialized bytes | 8,733 |
| Source and restore digest | `57ca569d0f4fa0abb8a8ad39954cd7ea5ed515a19dc9fcae934e7779b9d23d45` |
| Schema digest | `c30fdd8bb130d80806148e23acbf850664f048f21aeea1040cb110027a6681d6` |
| Exact restored match | Pass |
| Source logical integrity | Pass; six checks at zero |
| Restored logical integrity | Pass; six checks at zero |
| Tenant row isolation | Pass; Alpha 2, Beta 1 |
| Tamper negative control | Pass; changed digest detected |
| Export duration | 410.25 ms |
| Restore duration | 836.55 ms |

The materialized backup and full machine report remain ignored local artifacts under `outputs/`. These results do not establish a hosted backup, RPO, RTO, encryption property, or production recovery capability.

## Automated checks

| Check | Result |
| --- | --- |
| Tests | 31/31 pass across 5 files |
| TypeScript | Pass |
| ESLint | Pass |
| Production build | Pass |
| Production dependency audit | 0 findings |
| Credential-pattern and tracked-sensitive-filename scan | No matches |
| Diff whitespace check | Pass |

## Pending live gate

- Deploy the exact validated revision to the owner-only Site without changing access.
- Reconfirm unauthenticated and forged-header API rejection.
- Discover exactly the four approved WebMCP tools.
- Invoke `get_queue_summary` and verify that the structured result and visible activity update still match.
- Rehearse the page approval and approved apply sequence.
- Complete keyboard, 390px viewport, reduced-motion, and unsupported-WebMCP checks.
- Record GitHub SHA, Sites version, and final evidence.
