# Verification record

Verified on 2026-08-28 with Node.js `v24.12.0` and npm `11.6.2`.

## Release scope

This release is a private, synthetic returns-and-exchanges demonstration. It does not connect to Shopify, payment processors, carriers, inventory systems, or any other merchant service. Applying a plan mutates only the per-user demonstration workspace in D1. Repository publication, Site access, and deployment remained owner-only throughout this record.

## Source and deployment evidence

- Implementation commit: `075fcff240545c88f41c33e2c0b11fa60ace0111` (`feat: build accessible returns workflow`).
- GitHub repository: `tinatsntx/accessible-action-mode-returns`; visibility verified as `PRIVATE`; default branch `main`; remote `main` resolved to the implementation commit.
- Site project: `appgprj_6a919c82225881918367dbd316069230`.
- Saved Site version 1: `appgprj_6a919c82225881918367dbd316069230~appgver_a952d45fcc248191add6ac1768f4aaad`, built from the implementation commit and a successful local Vinext archive.
- Production deployment: `appgdep_6a91a02dea488191abe2ddea02ad51c1`, status `succeeded`.
- Owner-only URL: <https://accessible-action-mode-returns.tinatsntx.chatgpt.site>.
- Site access was re-read after deployment: current caller `owner`, custom access policy revision 1, one allowed owner account, no allowed groups, no editors, no external visitors, and external visitor invites disabled.
- The deployed URL was opened in the Codex in-app browser and served the expected ChatGPT authentication gate. Completing the consent prompt would share the owner's basic profile with the private Site, so that browser step was not taken without separate action-time consent.
- Historical source `Intake Rescue` remained clean at `3a2bdf7d59f3998eb3c90fedae5c3ef4ca10f4dc`; its source remote is retained for fetch provenance and push-disabled in this repository.

## Automated checks

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; `/` plus `/api/demo`, `/api/options`, `/api/order`, `/api/resolution`, and `/api/workspace` |
| `npm test` | Passed: 6 files, 66 tests |
| `npm run test:e2e` | Passed: 2 of 2 Playwright tests after the final backend hardening |
| `npm audit --omit=dev --audit-level=moderate` | 0 runtime vulnerabilities |
| `npm audit --audit-level=high` | Exit 0; four moderate development-only findings remain in the old `esbuild` dependency beneath `drizzle-kit`'s loader |
| `git diff --check` | Passed |
| Focused secret-pattern scan | No matches |

The only npm remediation offered for the development-only audit findings is a forced, breaking downgrade to `drizzle-kit@0.18.1`; it was deliberately not applied. There are no GitHub Actions workflows in this repository, so `gh run list` correctly returned an empty list rather than a CI result.

## Contract and workflow proof

- Tool-contract tests assert exactly five exported WebMCP tools: `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`.
- There is no approve, reject, reset, or stale-state tool. Those operations remain ordinary, same-origin page controls.
- Tool schemas are strict at every object boundary and share their versions, money, enum, and idempotency constraints with server validation.
- Playwright captures the actual definitions registered through `document.modelContext.registerTool`, invokes their real execute closures with an `AbortSignal`, and verifies page/tool state synchronization.
- The hero journey proves `AAM-2048`: jacket refund `$74.00`; shoes exchange to size 9 for `$0.00`; coffee maker kept; free QR drop-off; total refund `$74.00`; additional amount `$0.00`; and a clearly staged, not-submitted plan.
- Apply before page approval returns `APPROVAL_REQUIRED`. Page approval records attribution, time, and version. The first approved apply succeeds; repeated apply is visibly rejected and creates no second execution.
- Rejected, expired, policy-changed, order-stale, item-stale, plan-stale, and content-tampered plans fail closed without partial business mutation.

## Database and isolation proof

- Migration testing applies immutable migrations `0000` through `0004` to a fresh Miniflare D1 database, preserves a sentinel legacy audit row, asserts all historical and current tables, and completes the real stage, approve, and apply repository flow. On a fresh database, migrations `0000`–`0003` create empty legacy tables for upgrade compatibility; the returns runtime reads and writes only the tables added by `0004` and seeds no healthcare data.
- Repository integration tests cover one synthetic order per authenticated principal, workspace isolation, masked payment data, authoritative policy reads, exact calculations, plan expiry, order/item/policy version guards, approval/rejection races, exactly-once apply, idempotency namespaces, content tamper guards, atomic failure, and ordered workspace audit events.
- Reads, staging, decisions, apply attempts, duplicates, and stale failures are audited without raw profile, payment, or free-text secrets.

## Accessibility and ordinary-page proof

- The application works with `document.modelContext` absent; the same structured form can stage, review, approve or reject, and manually apply a plan.
- Browser checks cover keyboard-only use, landmarks, headings, labels, live-region errors, visible focus, reduced motion, 200% zoom/reflow, and absence of page-level horizontal overflow.
- The ordinary-page journey passes an `axe-core` scan with no detected violations in the tested state.

## Manual owner gates still closed

The following remain intentionally undone: public repository visibility, an open-source license choice, public Site access, a public demo video, Devpost submission, judge access instructions, and any real Shopify or merchant integration. Each requires a separate owner decision.
