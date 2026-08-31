# Verification record

This document is the historical synthetic baseline record from 2026-08-28. Current read-only Shopify development-store proof is recorded in [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md), and current publication status is recorded in [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md). The counts and deployment identifiers below describe that earlier baseline and are not the current release totals.

Verified on 2026-08-28 with Node.js `v24.12.0` and npm `11.6.2`.

## Release scope

At this baseline, the release was a private, synthetic returns-and-exchanges demonstration and did not connect to Shopify, payment processors, carriers, inventory systems, or any other merchant service. The later Shopify development-store adapter adds read-only order, returnability, and calculation evidence only; staging and apply still mutate only the per-user demonstration workspace in D1. Repository publication and Site access remained owner-only throughout this historical record.

## Source and deployment evidence

- Implementation commit: `075fcff240545c88f41c33e2c0b11fa60ace0111` (`feat: build accessible returns workflow`).
- GitHub repository: `tinatsntx/accessible-action-mode-returns`; visibility verified as `PRIVATE`; default branch `main`; remote `main` was re-read after each publication and matched the then-current local commit.
- Site project identifier: retained privately.
- Saved Site version 2: built from commit `c48455d9f2ffc3b88404b789c767f51ebd42f1de` and a successful local Vinext archive; the internal version identifier is omitted from public evidence.
- Production deployment status: `succeeded`; the internal deployment identifier is omitted from public evidence.
- Owner-only URL: <https://accessible-action-mode-returns.tinatsntx.chatgpt.site>.
- Site access was re-read after deployment: current caller `owner`, custom access policy revision 1, one allowed owner account, no allowed groups, no editors, no external visitors, and external visitor invites disabled.
- The deployed URL served the expected ChatGPT authentication gate. After the owner explicitly authorized the consent step, the Site loaded the authenticated synthetic workspace, identified the current shopper, and reported `5 agent tools ready`.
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

The only npm remediation offered for the development-only audit findings was a forced, breaking downgrade to `drizzle-kit@0.18.1`; it was deliberately not applied. No GitHub Actions workflow existed at this baseline. A workflow has since been prepared for the release candidate, but it is not CI evidence until it is pushed and a remote run completes.

## Contract and workflow proof

- Tool-contract tests assert exactly five exported WebMCP tools: `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`.
- There is no approve, reject, reset, or stale-state tool. Those operations remain ordinary, same-origin page controls.
- Tool schemas are strict at every object boundary and share their versions, money, enum, and idempotency constraints with server validation.
- Playwright captures the actual definitions registered through `document.modelContext.registerTool`, invokes their real execute closures with an `AbortSignal`, and verifies page/tool state synchronization.
- The hero journey proves `AAM-2048`: jacket refund `$74.00`; shoes exchange to size 9 for `$0.00`; coffee maker kept; free QR drop-off; total refund `$74.00`; additional amount `$0.00`; and a clearly staged, not-submitted plan.
- Apply before page approval returns `APPROVAL_REQUIRED`. Page approval records attribution, time, and version. The first approved apply succeeds; repeated apply is visibly rejected and creates no second execution.
- Rejected, expired, policy-changed, order-stale, item-stale, plan-stale, and content-tampered plans fail closed without partial business mutation.
- The authenticated owner-only Site walkthrough invoked all five registered tools against the synthetic D1 workspace. It staged plan `PLAN-A8244898`, visibly synchronized the not-submitted page review, blocked pre-approval apply with `APPROVAL_REQUIRED`, accepted the ordinary-page approval, and applied the local simulation once at `2026-08-28T14:59:39.555Z`.
- The successful owner-only Site simulation returned a `$74.00` pending refund state, the local `Stone · Size 9` exchange reservation, free QR drop-off, and local order transition `order-v1` to `order-v2`. No commerce provider was mutated. Reusing the same idempotency key returned `DUPLICATE_EXECUTION`; a final read showed the simulated order still at `order-v2`, the jacket and shoes at `item-v2`, and the untouched coffee maker at `item-v1`.

## Database and isolation proof

- Migration testing applies immutable migrations `0000` through `0004` to a fresh Miniflare D1 database, preserves a sentinel legacy audit row, asserts all historical and current tables, and completes the real stage, approve, and apply repository flow. On a fresh database, migrations `0000`–`0003` create empty legacy tables for upgrade compatibility; the returns runtime reads and writes only the tables added by `0004` and seeds no healthcare data.
- Repository integration tests cover one synthetic order per authenticated principal, workspace isolation, masked payment data, authoritative policy reads, exact calculations, plan expiry, order/item/policy version guards, approval/rejection races, exactly-once apply, idempotency namespaces, content tamper guards, atomic failure, and ordered workspace audit events.
- Reads, staging, decisions, apply attempts, duplicates, and stale failures are audited without raw profile, payment, or free-text secrets.

## Accessibility and ordinary-page proof

- The application works with `document.modelContext` absent; the same structured form can stage, review, approve or reject, and manually apply a plan.
- Browser checks cover keyboard-only use, landmarks, headings, labels, live-region errors, visible focus, reduced motion, 200% zoom/reflow, and absence of page-level horizontal overflow.
- The ordinary-page journey passes an `axe-core` scan with no detected violations in the tested state.

## Manual owner gates still closed at this baseline

The following remain intentionally undone: public repository visibility, an open-source license choice, public Site access, a public demo video, Devpost submission, judge access instructions, and any real Shopify or merchant integration. Each requires a separate owner decision.
