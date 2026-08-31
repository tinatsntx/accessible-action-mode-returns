# Provenance

## Challenge period

This project is being created during the OpenAI WebMCP Challenge submission period.

## Relationship to Intake Rescue

The entrant previously created **Intake Rescue** during the same WebMCP Challenge period. Intake Rescue is an entrant-owned WebMCP demonstration using:

- Page-registered WebMCP tools
- Shared page and agent state
- D1 persistence
- Authenticated workspace isolation
- Human-only page approval
- Expected-version checks
- Idempotency
- Atomic application
- Audit history
- Accessibility and operational hardening

After research showed substantial product overlap between the clinic workflow and existing healthcare automation products, the entrant chose a new end-user problem: accessibility-first returns and exchanges.

## Reuse policy

The new project may reuse entrant-owned challenge-period infrastructure and patterns from Intake Rescue, including:

- Deployment setup
- WebMCP registration utilities
- Authentication and workspace handling
- D1 transaction patterns
- Version guards
- Idempotency
- Approval attribution
- Audit sequencing
- Accessibility components
- Test and verification infrastructure

The new project must replace the domain-specific product:

- Clinic data
- Intake requests
- Recovery policies
- Staff roles and language
- Recovery plans
- Administrative reminders
- Healthcare positioning
- Demo fixtures
- Tool names and schemas

## Repository handling

- Intake Rescue remains unchanged.
- The new local folder is separate.
- The new GitHub repository is separate.
- The new repository may preserve commit history for transparency.
- A pivot-baseline commit identifies the point at which the commerce conversion begins.
- The README and Devpost description must clearly distinguish inherited challenge-period infrastructure from new returns-and-exchanges work.

## Third-party boundaries

- No Shopify proprietary source code is copied.
- Any Shopify integration uses official documentation, SDKs, and APIs under authorized credentials.
- No real merchant or customer data is committed.
- Public demo branding is fictional unless permission is established.
- No Keragon, Tebra, Thryve, or other third-party code or data is used.

## Shopify development-store boundary

On 2026-08-28, minimum read-only discovery through the owner-connected Shopify MCP found a `Trial` shop with `shop.plan.partnerDevelopment = false`; that historical safety gate correctly stopped all work against that shop.

On 2026-08-30, the connector was reauthorized to the owner-selected `AAM Returns Test` Shopify Dev store. The store is Basic and reports `shop.plan.partnerDevelopment = true`. A fictional, test-only, paid, fulfilled order `AAM-2048` was created in that development store for bounded proof. Read-only `returnableFulfillments` and `returnCalculate` verified the jacket `$74.00` refund, size-9 shoe exchange at `$0.00`, and coffee-maker keep outcome. This is Shopify Levels 1–2 read-only proof. No live return, refund, label, fulfillment, or exchange record was created; `returnProcess` was never used.

The Shopify helper app has read-only scopes. Any runtime client-credential configuration is server-only and separate from connector authorization. The application's staging and apply path remains local simulated execution in an isolated D1 workspace; it does not issue a Shopify refund, reserve live inventory, create a label, or mutate a production merchant order. Credentials and customer data are not committed, placed in D1, or sent to client JavaScript. Levels 3–4 and public release remain owner-gated. See [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md), [SHOPIFY_PATH.md](SHOPIFY_PATH.md), [SHOPIFY_TEST_FIXTURE.md](SHOPIFY_TEST_FIXTURE.md), and [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md).

## Honest submission statement

Suggested wording:

> Accessible Action Mode — Returns & Exchanges was developed during the WebMCP Challenge. It reuses entrant-owned WebMCP safety and shared-state infrastructure first built earlier in the same challenge for a separate synthetic workflow. The return and exchange data model, tool contracts, merchant rules, accessible shopper experience, fixtures, evaluations, and demonstration were newly implemented for this submission. No third-party proprietary code or real customer data is included.

For accuracy, the current private proof also includes read-only Shopify development-store evidence for the fictional `AAM-2048` order. All demonstrated return/exchange application effects remain simulated locally; no live financial, fulfillment, label, inventory, or `returnProcess` operation is part of this submission.
