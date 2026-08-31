# Shopify 10x verification record

## Current continuation record — 2026-08-31 (CDT)

This is the authoritative status for the Shopify conversion on the `shopify-live-proof` branch. The 2026-08-28 Trial-store safety stop is retained below as historical evidence; it is superseded for this continuation by the re-authorized Dev store and the checks recorded here.

### Current outcome

Shopify Gate A passed against the `AAM Returns Test` Dev store. The connected store is a Shopify Partner Development store (`partnerDevelopment: true`), on Basic, using USD. The product and order fixture is synthetic and test-only. The highest provider proof achieved is **Level 2 — read-only Shopify order/returnability/calculation proof**. Apply remains a local, simulated D1 workflow; no Shopify mutation was attempted.

Private Site version 6 was saved from and deployed at exact source commit `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457`. The owner-only page returned HTTP 200, environment revision 1 was attached to the deployment, and the production D1 binding contains the complete 19-table schema including `commerce_source_snapshots`. A complete owner-authenticated in-app-browser journey passed against `AAM-2048`: the page exposed exactly five live WebMCP descriptors; read Shopify-authoritative order/options; staged the hero plan; rejected apply before ordinary-page approval; read back approval; applied exactly once in `simulated_only` mode; rejected a duplicate with no second effect; and produced no console errors. This is private owner-session evidence; a clean-session judge smoke remains pending. Identity-less API probes were correctly rejected with `UNAUTHORIZED`.

This record must not be read as evidence of a public release, real refund, real exchange, label purchase, fulfillment operation, or production Shopify write.

### Store Gate A and fixture

| Item | Verified value |
| --- | --- |
| Store | `AAM Returns Test` |
| Domain | `aam-returns-test.myshopify.com` |
| Store type | Dev / Partner Development |
| `shop.plan.partnerDevelopment` | `true` |
| Plan | Basic |
| Currency | USD |
| Order | `AAM-2048`, test order, paid, fulfilled |
| Fixture contents | Midnight Field Jacket ($74), Stone Running Shoes ($96), Matte Countertop Coffee Maker ($119) |
| Data policy | Synthetic products, order, customer, transaction, tracking, and inventory only |

The target order contains exactly the three fictional fixture items. No real customer or payment data is in scope.

### Live Level 1–2 read proof

- The server-only Shopify development adapter authenticated through the configured app path and enforced the fixed Dev-store/order/fixture allowlist.
- Live Shopify `returnableFulfillments` returned all three fixture items, including the size-9 replacement variant as available at $96.
- Read-only `returnCalculate` for jacket refund + shoe refund + size-9 exchange returned jacket `-$74`, shoes `-$96`, exchange `+$96`, for a **$74 refund and $0 additional charge**.
- No Shopify return, refund, exchange, fulfillment, inventory, payment, shipping, or other mutation record was created.
- The adapter has no provider write capability and does not expose credentials to the browser, D1, logs, or tool output.

### Current product and tool contract

- Exactly five tools are exposed: `get_order`, `get_return_exchange_options`, `stage_resolution_plan`, `get_resolution_plan`, and `apply_approved_resolution`.
- There is no approval or rejection tool. Approval remains an ordinary page action, and the apply tool requires that page approval.
- Shopify-backed reads are marked as Shopify-authoritative. Apply is explicitly labeled simulated-only and updates local D1 state only; it does not call Shopify `returnCreate`, `returnProcess`, refund, exchange, fulfillment, inventory, or payment APIs.
- The `AAM-2048` conditional demo ground truth is jacket refund $74, size-9 shoe exchange $0, coffee maker keep, free QR drop-off, total refund $74, and additional charge $0.

### Current verification evidence

| Check | Result |
| --- | --- |
| Shopify adapter focused tests | Passed: 11 of 11 |
| Existing unit/integration tests | Passed: 68, including authentication, policy, validation, contracts, migrations, and synthetic D1 workflow |
| Shopify repository tests | Passed: 8; focused local HTTP repository workflow completed |
| Combined unit/integration count | Passed: 87 of 87 across 8 files |
| Playwright E2E | Passed: 2 of 2 |
| GitHub Actions | Passed: run `33401292677` at exact SHA `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457` — install, typecheck, lint, 87 Vitest tests, 2 Playwright tests, and build |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm audit --omit=dev --audit-level=moderate` | Passed: 0 runtime vulnerabilities |
| `npm audit --audit-level=high` | Passed at the high threshold; known moderate development-only findings remain below `drizzle-kit` |
| `git diff --check` | Passed |

### Private deployment evidence

| Item | Verified value |
| --- | --- |
| Source branch | `shopify-live-proof` |
| Deployed commit | `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457` |
| Site version | 6 |
| Deployment | Succeeded, environment revision 1 |
| URL | <https://accessible-action-mode-returns.tinatsntx.chatgpt.site/> |
| Access | Custom owner-only; one owner, no groups, editors, or external visitors |
| Runtime settings | Five expected key names; client ID and client secret stored as redacted Sites secrets |
| Temporary credential handoff | Deleted after environment readback |
| Production page health | HTTP 200 with expected Accessible Action Mode title |
| Production D1 | `DB` binding, 19 tables, `commerce_source_snapshots` present |
| Auth boundary | Identity-less Site dispatch cannot create or read a shopper workspace; returns `UNAUTHORIZED` |
| Owner-authenticated live journey | Passed for `AAM-2048`; exactly five tools; Shopify-authoritative reads; exact staged plan; page-only approval; one `simulated_only` apply; duplicate rejected; no console errors |

### Pending gates

- Run a clean-session judge smoke after public Site access is explicitly approved. The completed owner-session journey does not count as public-access evidence.
- Levels 3–4 (Shopify mutation or external fulfillment/refund proof) are intentionally not attempted.
- Public repository/license/access, public Site exposure, video, and Devpost submission remain owner-gated and unclaimed.

## Historical 2026-08-28 safety-stop record

The sections below preserve the original Trial-store safety-stop evidence. Their old counts, store state, and “not attempted” conclusions describe that earlier run and do not replace the current continuation record above.

## Outcome

Shopify MCP discovery completed against an empty Trial, non-development shop. The safety gate stopped all Shopify writes and product-code work. The synthetic fallback remains the only verified workflow and the private Site was not changed.

Highest Shopify proof level achieved: **Level 0 — existing synthetic proof, plus read-only connector discovery**.

Level 1 was not attempted because a real development-store order did not exist in a store that passed the safety gate.

## Baseline protection

| Item | Verified value |
| --- | --- |
| Baseline commit | `1b3665d53c5f2360eb390ef7809f80ab69949a4b` |
| Annotated tag | `submission-safe-1b3665d` → baseline commit |
| Fallback branch | `submission-safe` → baseline commit |
| Working branch | `shopify-live-proof`, created from baseline |
| Repository | Private `tinatsntx/accessible-action-mode-returns` |
| Default branch | `main` |
| Private Site project | Internal identifier omitted from public evidence |
| Private Site | <https://accessible-action-mode-returns.tinatsntx.chatgpt.site/> |
| Site version | Version 3, unchanged during the historical 2026-08-28 pass |

The remote tag was dereferenced and the remote fallback/working branches were re-read at the exact baseline commit before documentation work began.

## Store-safety evidence

Validated Admin GraphQL query:

```graphql
query TenXStoreSafety {
  shop {
    id
    name
    myshopifyDomain
    setupRequired
    customerAccounts
    plan {
      partnerDevelopment
      publicDisplayName
      shopifyPlus
    }
  }
}
```

Safe result summary:

- Store alias: Connected Trial shop.
- Redacted domain: `7a…dz.myshopify.com`.
- `plan.partnerDevelopment`: `false`.
- `plan.publicDisplayName`: `Trial`.
- `plan.shopifyPlus`: `false`.
- `setupRequired`: `false`.
- `customerAccounts`: `OPTIONAL`.

Validated count query results:

| Resource | Count | Precision |
| --- | ---: | --- |
| Orders | 0 | Exact |
| Test orders (`test:true`) | 0 | Exact |
| Products | 0 | Exact |
| Customers | 0 | Exact |

No individual customer or order details were retrieved.

## Surfaces used

Read-only connector surfaces used:

- Shop information read.
- Admin GraphQL schema introspection for `Shop`, `ShopPlan`, `Order`, `QueryRoot`, `AppInstallation`, `App`, `LineItem`, and `Count`.
- GraphQL validation.
- Admin GraphQL queries for store safety, current app/scopes, test-order count, and aggregate counts.

Official documentation was checked for Customer Account API authentication, `orderRequestReturn`, `returnCalculate`, `returnCreate`, `returnProcess`, exchanges, and Shopify WebMCP.

Mutation surfaces used: **none**.

## Explicit negative proof

- No `graphql_mutation` call.
- No product, variant, collection, customer, order, draft order, fulfillment, inventory, return, exchange, media, theme, or discount write.
- No fixture or Shopify GID persisted.
- No connector credential exported, printed, persisted, committed, placed in D1, or sent to client JavaScript.
- No runtime Shopify authentication configured.
- No adapter or app code added.
- No Site deployment or access-policy change.
- No `returnProcess`, refund, refund calculation used as execution, payment capture, invoice, fulfillment release, inventory allocation, label, shipping purchase, or carrier operation.
- No repository visibility, license, video, or Devpost action.
- No Intake Rescue change.

## Authentication conclusion

The connected MCP authorizes Codex to inspect the shop; it is not a credential source for the deployed application. A future standalone Site integration needs its own Shopify app authorization-code path for Admin GraphQL, or a buyer OAuth session for the Customer Account API. Shopify's current documentation says the Customer Account API authenticates buyers rather than apps and exposes discovery endpoints for OAuth and GraphQL URLs. No such runtime app/client configuration was available from this connector.

## Resume instruction

Create or switch the connector to a Shopify **Dev** store and reconnect/re-authorize it. Then ask Codex to continue. Before any fixture write, Codex must re-run the live safety query and observe:

```text
shop.plan.partnerDevelopment === true
```

## Verification status

The existing synthetic release evidence remains in [VERIFICATION.md](VERIFICATION.md). This pass changed documentation only, so it introduced no Shopify adapter tests or Shopify browser walkthrough.

The unchanged synthetic fallback passed:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | Passed: 6 files, 66 tests |
| `npm run test:e2e` | Passed: 2 of 2 Playwright tests |
| `npm run build` | Passed |
| `npm audit --omit=dev --audit-level=moderate` | Passed: 0 runtime vulnerabilities |
| `npm audit --audit-level=high` | Exit 0; four known moderate development-only findings remain below `drizzle-kit` |
| Markdown internal-link check | Passed |
| Focused secret-pattern and sensitive-file scans | Passed |
| `git diff --check` | Passed; line-ending conversion notices only |

The available remediation for the development-only audit findings remains a forced breaking downgrade to `drizzle-kit@0.18.1`, so it was not applied.
