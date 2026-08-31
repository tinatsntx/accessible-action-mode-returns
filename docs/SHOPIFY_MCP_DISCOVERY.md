# Shopify MCP discovery

Historical discovery date: 2026-08-28 (CDT)
Current discovery date: 2026-08-30 (CDT)

## Current discovery — 2026-08-30

The connector is authorized to **AAM Returns Test** at `aam-returns-test.myshopify.com`. The live store safety query returned a Basic plan with `shop.plan.partnerDevelopment: true`, so the development-store gate passed.

Validated query shape:

```graphql
query VerifyDevelopmentStore {
  shop {
    name
    myshopifyDomain
    plan {
      partnerDevelopment
      publicDisplayName
    }
  }
}
```

The verified fictional fixture is order `AAM-2048`, marked `test:true`, paid, and fulfilled, with exactly three fictional items. Read-only `returnableFulfillments` plus `returnCalculate` established the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep outcome. Levels 1–2 are achieved. Levels 3–4 were not attempted; `returnProcess` was never used.

The CLI helper app has read-only scopes only. Its client-credential runtime path is separate from the connector authorization and is not treated as deployed runtime authorization. No live return, refund, label, or fulfillment mutation occurred.

## Historical safety result — 2026-08-28

The connected shop is an empty Shopify Trial shop, safely identified here only as `7a…dz.myshopify.com`.

The authoritative Admin GraphQL result was:

```json
{
  "setupRequired": false,
  "customerAccounts": "OPTIONAL",
  "plan": {
    "partnerDevelopment": false,
    "publicDisplayName": "Trial",
    "shopifyPlus": false
  }
}
```

`partnerDevelopment: false` fails the handoff's development-store safety gate. A Trial plan and zero records do not establish a development/test store. Discovery therefore remained read-only and no Shopify mutation was attempted.

The connector reported this merchant-facing notice:

> Plan: trial — you'll need to upgrade before you can start selling and unlock full features

No shop email, customer identity, address, payment data, token, or secret is recorded here.

## Historical minimum live inspection — 2026-08-28

Validated, read-only Admin GraphQL queries established:

- `ordersCount`: `0` with exact precision.
- `ordersCount(query: "test:true")`: `0` with exact precision.
- `productsCount`: `0` with exact precision.
- `customersCount`: `0` with exact precision.
- Connected connector: historical connector snapshot (exact internal app identity omitted from this public record).

No individual order or customer record was read.

## Historical connector capability snapshot — 2026-08-28

The historical connector exposed a broad Admin capability surface, including write-capable operations. This snapshot is retained only to document the earlier safety review: none of those write capabilities were used for this project, and no Shopify mutation was attempted. Exact connector app identifiers and detailed scope inventories are intentionally omitted from this public record.

The current CLI helper and application adapter are read-only for Shopify. They use allowlisted development-store reads and calculation queries only. Local plan approval and simulated apply remain isolated application behavior; they do not invoke Shopify write APIs.

## Tool inventory

The connector exposed exactly 27 callable tools. Full callable identifiers use the prefix `mcp__codex_apps__shopify_`; exact short names and top-level input summaries follow.

The complete captured TypeScript input declarations, including nested fields and enums, are preserved in [SHOPIFY_MCP_TOOL_SCHEMAS.md](SHOPIFY_MCP_TOOL_SCHEMAS.md). The table below is the operational classification of that exact snapshot.

| Tool | Input shape | Behavior and limit |
| --- | --- | --- |
| `add_to_collection` | `collectionId: string`, `productIds: string[]` | Write; full GIDs required. |
| `bulk_update_product_status` | `status: ACTIVE\|DRAFT\|ARCHIVED`, `collectionId?`, `productIds?` | Write; at least one target; a collection path covers only its first 50 products and partial failure is possible. |
| `create_collection` | `title`; optional description, HTTPS image, product GIDs, rule set, sort order | Write and publish; product IDs and a smart rule set are mutually exclusive. |
| `create_discount` | `code`, `title`, `percentage`; optional dates, audience, product/collection, and minimum fields | Write; audience/start must be explicit; mutually exclusive scope/minimum pairs; at most 50 direct products. |
| `create_product` | `title`; optional description, type, vendor, status, tags, images, options, variants, collection | Write; variants require option names; defaults to draft and untracked inventory. |
| `find_sample_product` | `query`, `limit?` | Discovery, but its widget can create a draft product after user interaction; internal result ceiling 10. |
| `get_collection` | `id: string` | Read by collection GID. |
| `get_inventory_levels` | `productId: string` | Read variant/location quantities; prerequisite to inventory writes. |
| `get_new_store_previews` | `productOrService`, `targetAudience`, `brandStyle`, `userUnderstandsNewStoreOnly: true`; optional `locale`/`storeIntents` | New-store preview provisioning, not an existing-store theme editor. |
| `get_order` | `id: string` | Read by GID or exact order name; response can contain customer, address, and tracking data and therefore requires minimization. |
| `get_product` | `id: string` | Read by full product GID. |
| `get_shop_info` | `{}` | Read name/domain/email/plan/currency/timezone/country; does not itself expose the authoritative development flag. |
| `graphql_mutation` | `query: string`, `variables?: object` | Admin write surface; requires schema inspection, validation, and host confirmation. Confirmation does not override the store-safety gate. |
| `graphql_query` | `query: string`, `variables?`, `after?`, `first?` | Admin read surface; `first` is 1–50 and requested fields may be sensitive. |
| `graphql_schema` | `type_name: string` | Read-only schema introspection. |
| `list_customers` | `first?`, `query?` | Read; can expose email/phone, so it was not used. Invalid search fields can broaden results. |
| `list_orders` | `first?`, `query?` | Read recent order summaries; no cursor input. |
| `run_analytics_query` | `query: string` | Read-only ShopifyQL analytics. |
| `search_collections` | `after?`, `first?`, `reverse?`, `search_query?`, `sort_key?` | Read, maximum 50 per call; invalid filters can be ignored. |
| `search_docs_chunks` | `prompt`, `api_name?`, `max_num_results?` | Official-document search, not store state. |
| `search_products` | `after?`, `first?`, `reverse?`, `search_query?`, `sort_key?` | Read, maximum 50 per call; invalid filters can be ignored. |
| `set_inventory` | inventory item/location GIDs, `quantity`, `compareQuantity`, `reason?` | Write with optimistic quantity comparison. |
| `switch_shop` | open object | Changes connector authorization state and must be followed by a shop-scoped call. |
| `update_collection` | `id`; optional title, description, image, sort order, rule set | Write; a supplied rule set replaces all existing rules. |
| `update_product` | `id`; optional title, description, status, images, media removal, variant updates | Write; full GIDs and hosted images required. |
| `upload_image` | one of local `imageFile` or public `sourceUrl`; optional alt/filename | Write; stores permanent Shopify CDN media. |
| `validate_graphql_codeblocks` | `codeblocks[]`, optional API selector | Read-only validation; raw GraphQL only and no execution. |

## Capability gaps

- There is no connector executor for a buyer-authenticated Customer Account API session, OAuth flow, or `orderRequestReturn`.
- The validator can check Customer Account API syntax, but the live query and mutation tools are Admin GraphQL surfaces.
- There is no dedicated return/exchange eligibility, quote, request, exchange, or reconciliation tool. Relevant Admin operations are only potentially reachable through generic GraphQL and remain forbidden on this shop.
- There is no typed test-customer, order, fulfillment, return, or exchange creator. Generic GraphQL does not relax the safety gate.
- The connector does not supply a safe runtime credential bridge to the deployed Site.
- The connector does not prove protected-customer-data approval or configured Customer Account API OAuth.
- Remote idempotency, pending-state persistence, and ambiguous-response reconciliation would need to be built in the application adapter.

## Current official API boundary

Official Shopify documentation showed `2026-07` as the current latest Admin and Customer Account API version on the discovery date, and confirms that:

- The Customer Account API is buyer-authenticated and requires its own OAuth authorization; discovery endpoints should be used rather than hard-coded endpoints.
- Self-serve returns require authenticated Customer Account API requests, fulfilled items, Customer Account API 2025-04 or newer, and protected-customer-data compliance.
- `orderRequestReturn` submits a merchant-reviewable request rather than directly creating an approved return.
- Admin `returnCalculate` calculates financial impact without creating a return.
- Exchanges require Admin authentication plus the returns read and write permissions; `returnCreate` records intent, while `returnProcess` later confirms exchange items, creates fulfillment orders, and affects financial reporting.

Sources: [Customer Account API](https://shopify.dev/docs/api/customer/latest), [self-serve returns](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-self-serve-returns), [return management](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-return-management), [exchanges](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/manage-exchanges), and [return processing](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/migrate-to-return-processing).

## Historical resume condition — superseded 2026-08-30

Create or switch to a Shopify Dev store, reconnect/re-authorize the connector, and repeat the read-only query. No fixture write may begin unless `shop.plan.partnerDevelopment === true` is observed live.

The superseding current result is recorded above: the connector now targets the verified AAM Returns Test development store and Levels 1–2 evidence is available. This document retains the original Trial-store safety stop as historical evidence.
