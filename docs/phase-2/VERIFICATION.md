# Phase 2 Verification

Verified locally and against the owner-only production Site on 2026-08-27 using deterministic synthetic data.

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

## Private deployment and live WebMCP gate

Validated source commit `bd44162305c5ef9dac64e62752a4c9660c29662d` was pushed to GitHub `main` and the Sites source repository, saved as Sites version 7, and deployed successfully without changing access.

| Live check | Result |
| --- | --- |
| Site access | Custom owner-only; one allowed account, zero groups, zero external visitors |
| Unauthenticated `/api/workspace` | `401` |
| Forged `oai-authenticated-user-id` request | `401` |
| Discovered WebMCP tools | Exactly the four approved tools |
| `get_queue_summary` | Structured result; revision `q1-6-10-3`; `readOnly: true` |
| Ordinary-page synchronization | Activity advanced from 22 to 23 events and visibly recorded the same read and revision |
| 390px-class viewport | No page-level horizontal overflow; queue owns its 860px table overflow |
| Keyboard landmarks | Skip link and labeled queue scroll region both receive focus; queue region has `tabindex="0"` |
| Reduced motion | Media query matched; smooth scrolling became `auto`; button transition duration became `0s` |

The current in-app browser supports WebMCP, so unsupported mode was not forced by mutating the live page. The committed fallback is explicitly bounded: when `document.modelContext` is unavailable, the ordinary page stays usable and displays its ordinary-page-mode explanation. Loading and error semantics are covered by the deployed markup; failure operations remain covered by the API and integration suites.
