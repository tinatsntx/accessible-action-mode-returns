# Shopify 10x verification record

Recorded on 2026-08-28 (CDT).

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
| Private Site project | `appgprj_6a919c82225881918367dbd316069230` |
| Private Site | <https://accessible-action-mode-returns.tinatsntx.chatgpt.site/> |
| Site version | Version 3, unchanged during this pass |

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
