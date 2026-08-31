# Shopify productization plan

**Status:** post-hackathon roadmap; planning document only

**Snapshot:** 2026-08-31

This document separates the current WebMCP challenge proof from the work required to
offer Accessible Action Mode as an installable Shopify app. It does not authorize a
Shopify mutation, create or store credentials, change distribution, publish a site,
or submit an app for review.

## Executive decision

Do not attempt a public Shopify App Store conversion before the WebMCP Challenge
submission is frozen. The current project is a credible challenge demo and a useful
technical seed, but it is not yet an installable, multi-merchant Shopify product.

The recommended sequence is:

1. Finish and submit the synthetic/Shopify-read proof.
2. Validate the focused returns problem with five independent Shopify merchants.
3. Run a one-store, request-only pilot after the authentication and shopper-surface
   feasibility gates pass.
4. Build the public-distribution version only if the merchant and safety gates pass.

The expected engineering and pilot-readiness window for a public product is **10–16
weeks after the hackathon**, excluding Shopify's external App Store review timing.
A narrowly bounded one-store pilot can be earlier, but it should not be represented
as a public app or as live refund/fulfillment capability.

## Present state: what is and is not proven

The authoritative project records are [README.md](../README.md),
[SHOPIFY_PATH.md](SHOPIFY_PATH.md), [SHOPIFY_MCP_DISCOVERY.md](SHOPIFY_MCP_DISCOVERY.md),
[TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md), and
[PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md).

| Area | Current evidence | Productization implication |
| --- | --- | --- |
| Core workflow | Five vendor-neutral tools, ordinary-page approval, version/expiry/idempotency guards, and a deterministic synthetic workspace | Preserve the contract and move provider access behind an explicit adapter interface |
| Shopify source | AAM Returns Test is a Partner Development store; fictional `AAM-2048` read through `returnableFulfillments` and `returnCalculate`; Shopify Levels 1–2 | This proves bounded read integration, not a merchant installation or production execution path |
| Apply | Local D1 simulation only; no `returnProcess`, refund, label, fulfillment, inventory, payment, or merchant mutation | First live capability must be request-only and merchant-reviewable; financial/fulfillment processing needs a separate gate |
| Authentication | Connector authorization and any server-side client-credential path are explicitly separate; no buyer Customer Account OAuth is implemented | Build Shopify app auth and buyer auth as separate trust boundaries |
| Tenancy | Challenge workspaces are isolated synthetic principals, not installed shops with durable credentials | Add `shop_id`-scoped storage, sessions, keys, webhooks, rate limits, and audit records |
| Shopper surface | Private owner-authenticated Site and a normal accessible page | Prove a Shopify customer-account-compatible surface can run the WebMCP registration and buyer-authenticated order flow |
| Distribution | No public Shopify app, listing, install flow, license, or App Store review | Start with a controlled custom-distribution/dev-store pilot, then decide whether public distribution is justified |
| Evidence | Local tests pass for the challenge implementation; no claim of public CI, production customer use, or live Shopify return processing | Add provider, auth, tenant, browser, webhook, and operational evidence before launch |

No real credentials, real customer data, or production Shopify effects belong in this
plan's examples, tests, repository, tool output, or video. Development-store values
such as `AAM-2048` remain fictional test evidence only.

## Product position

### Do not sell generic WebMCP enablement

Shopify now provides WebMCP tools on Liquid storefronts and Hydrogen developer
preview storefronts without an installation step. Those native tools cover catalog
search, product details, cart actions, checkout navigation, order-history navigation,
and policy/FAQ search; current agent support is Chromium-focused. See Shopify's
[WebMCP tools documentation](https://shopify.dev/docs/api/web-mcp).

Sodium is a relevant adjacent competitor: its public product describes repository
analysis, an approved one-line script, versioning/rollback, confirmation controls,
and agent analytics. Its public positioning is generic website-to-agent tooling,
not evidence that it supplies this product's returns policy, order eligibility, or
exactly-once post-purchase workflow. See [Sodium's public product page](https://sodium.result.dev/).

Therefore these are weak headlines:

- “Turn any Shopify store into WebMCP.”
- “An AI that gives refunds.”
- “A generic agent script for Shopify.”

The stronger wedge is:

> **Accessible Action Mode gives a shopper one agent-ready return doorway that uses
> the merchant's live policy and order state, explains one exact multi-item plan,
> and submits only after the shopper approves it.**

This complements Shopify's native catalog/cart/order navigation tools. The product's
defensible work is domain behavior: conditional item-by-item outcomes, integer-safe
money, policy and inventory authority, accessible review, page-controlled approval,
stale-state rejection, exactly-once request submission, and a useful audit trail.

### Initial target customer

Start with Shopify merchants whose returns are frequent enough to create support
work and whose policies contain real conditional decisions: apparel, footwear,
lifestyle, and other stores where an exchange may depend on size availability,
price difference, delivery state, return windows, or a paid/free shipping method.

The first customer is the merchant operations owner or support lead. The shopper is
the end user whose order and customer-account session authorize the task. Do not
assume that a merchant wants autonomous refunds; the product promise is a clear
request and approval workflow.

### Production MVP boundary

Keep the five challenge tools and their page-approval model:

1. `get_order`
2. `get_return_exchange_options`
3. `stage_resolution_plan`
4. `get_resolution_plan`
5. `apply_approved_resolution`

For the first live pilot, `apply_approved_resolution` should submit a
merchant-reviewable return request through the appropriate official Shopify path,
not silently call a direct financial or fulfillment operation. Shopify's self-serve
returns documentation describes the buyer-authenticated Customer Account API and
the `orderRequestReturn` flow; [return management](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-return-management)
and [exchange guidance](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/manage-exchanges)
define the merchant-side work that must follow. `returnProcess` remains a later,
separately approved capability.

The first pilot should not include a generalized returns marketplace, carrier-label
procurement, automatic refund issuance, inventory reservation, multi-platform
connectors, or a native replacement for Shopify's returns UI.

## Distribution choice

Shopify says the distribution method is a durable decision. Public distribution can
install on multiple stores and requires approval; custom distribution is for a
single store, stores in one Plus organization, or eligible development stores and
does not require App Store approval. Embedded and non-embedded apps use different
authentication choices. Confirm current rules before creating the Partner app.
See [About app distribution](https://shopify.dev/docs/apps/launch/distribution).

| Path | Use | Benefits | Hard limits / exit condition |
| --- | --- | --- | --- |
| Dev-store proof | AAM Returns Test and other transfer-disabled development stores | Safe fixture, no real customer effects, fast API and browser iteration | Does not prove production buyer auth, merchant demand, or App Store eligibility |
| One-store custom pilot | One owner-approved merchant store with request-only submission | Small blast radius, direct support, validates order/policy mapping and shopper UX | Not a general downloadable product; custom distribution cannot serve five unrelated merchants unless they share the allowed organization; no Shopify Billing for custom distribution |
| Public multi-store app | Multiple independent merchants | Real install link, App Store discovery, Shopify Billing, scalable distribution | Requires public app architecture, protected-data review, compliance webhooks, listing, support/privacy materials, quality checks, and Shopify approval |

The recommended decision is **one-store pilot first, public distribution only after
validation**. Five independent design partners will likely require public
distribution unless they are within one eligible Plus organization or are handled as
separate controlled development/custom arrangements. That distinction must be
resolved with the Partner dashboard before promising an install link.

## Reference architecture

```text
Shopify merchant installs public/custom app
        |
        +--> Embedded Admin app: App Bridge + Polaris
        |       merchant policy, requests, audit, install health
        |
        +--> Shopper customer-account surface
                buyer auth -> Customer Account API
                live order/fulfillment -> policy resolver -> WebMCP tools
                stage -> page review -> shopper approval
                approved request -> guarded request-only Shopify mutation

App backend
  verified shop session + verified buyer session
  tenant-scoped data + encrypted server-side sessions
  adapter boundary for Admin GraphQL / Customer Account API
  idempotency + optimistic versions + outbox/reconciliation
  HMAC webhooks + privacy deletion + structured redacted audit
```

### 1. Scaffold and deployment

Use the current Shopify CLI and a currently supported official app template. The
initial spike should verify the current CLI version, Node requirement, API version,
template choice, and deployment target before committing to generated files. The
expected workflow is conceptually:

```text
shopify app init
shopify app dev
shopify app deploy
shopify app release
```

Do not copy credentials into a repository or a browser. Keep local values in an
ignored development environment, production values in the hosting/secret manager,
and use separate Partner apps or environments for development and production.
Pin and verify the current Admin API version at implementation time; Shopify's
documentation changes independently of this roadmap.

### 2. Merchant authentication and Admin surface

For an embedded public app, use Shopify's current token-exchange/session approach
through the official app framework, with durable server-side session storage. Use
App Bridge and Shopify's current UI guidance for the merchant-facing Admin app.
The Admin surface should let a merchant:

- configure and version return/exchange rules;
- see pending shopper requests and the reason for each outcome;
- approve, reject, or manually resolve a request on the merchant side;
- inspect redacted audit history and integration health; and
- revoke or reconnect the shop integration.

Request only scopes needed for the selected MVP. Admin access tokens must never be
sent to the browser, written to D1 rows accessible to shoppers, or logged. Shopify's
[App Store requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements)
require secure platform-native behavior, session-token handling for embedded apps,
truthful functionality, and least-privilege operational discipline.

### 3. Shopper authentication and surface feasibility spike

Admin OAuth is not buyer authentication. A shopper-facing return flow needs a
Customer Account API authorization/session and must derive the customer and order
from that verified buyer context. Shopify's [self-serve returns documentation](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-self-serve-returns)
and [Customer Account API reference](https://shopify.dev/docs/api/customer/latest)
are the authority for current endpoints, versions, protected-customer-data rules,
and scopes.

Before building the full product, run a disposable development-store spike to answer
one question: can the selected Customer Account surface execute the five WebMCP
registrations while preserving the live authenticated page state?

Preferred order of investigation:

1. Customer-account-compatible app/extension surface that can render the accessible
   review UI and register tools in the shopper's tab.
2. A hosted authenticated return page reached from the customer account with a
   short-lived, signed handoff if an extension sandbox cannot run the WebMCP bridge.
3. A theme/app-proxy path only if its authentication, privacy, and WebMCP behavior
   are explicitly verified for the target storefront configuration.

Do not assume that an Admin iframe, a Customer Account API token, an app proxy, or a
generic script tag can substitute for one another. Record the exact surface, auth
context, browser behavior, and supported API version in the feasibility result.

### 4. Tenant and data model

Every persistent business row must carry an immutable internal `shop_id`; every
lookup, cache key, audit event, idempotency key, and background job must be scoped by
that value. Never use a user-supplied shop domain, order ID, or plan ID as a tenant
selector. Resolve Shopify GIDs only after the authenticated session establishes the
shop.

Minimum entities:

- `shops`: Shopify shop ID/domain, install state, API version, scope set, deletion
  state, timestamps, and encrypted secret references;
- `shop_sessions`: online merchant sessions and offline/background authorization,
  with expiry/rotation metadata;
- `buyer_sessions`: short-lived Customer Account authorization metadata, never raw
  buyer tokens in client-visible state;
- `orders` and `order_items`: normalized minimum fields, Shopify GIDs, source
  versions, fulfillment/returnability snapshots, and retention metadata;
- `policies`: merchant policy versions and effective timestamps;
- `resolution_plans`: captured order/item/policy versions, expiry, exact item
  resolutions, fees, approval attribution, and status;
- `executions` / `idempotency_keys`: unique per shop and request key, provider status,
  retry state, and reconciliation outcome; and
- `audit_events`: ordered, redacted, tenant-scoped actions.

Enforce composite uniqueness such as `(shop_id, provider_order_gid)`,
`(shop_id, plan_id)`, `(shop_id, idempotency_key)`, and `(shop_id, provider_request_id)`.
Use foreign keys or equivalent transaction checks so an ID from another shop cannot
be accepted even when it is syntactically valid.

### 5. Provider adapter

Keep provider code behind narrow interfaces rather than spreading Shopify calls
through the UI or tool handlers:

```text
OrderReader
  getAuthenticatedOrder(shop, buyer, orderRef)
  getReturnability(shop, buyer, order)

PolicyReader
  getEffectiveMerchantPolicy(shop, order, at)

ReturnCalculator
  calculateOptions(order, policy, intents)

ReturnRequester
  requestMerchantReview(shop, buyer, approvedPlan, idempotencyKey)

Reconciler
  reconcileProviderStatus(shop, providerRequestId)
```

The synthetic adapter remains useful for deterministic tests, but production must
fail closed if Shopify is unavailable or a buyer session is missing. It must not
silently substitute `AAM-2048` or synthetic policy for a real shopper.

## Safety, privacy, and Shopify compliance

The product handles order, customer, fulfillment, payment-destination, and potentially
address information. Treat every provider response as sensitive even when the demo
fixture is fictional.

### Non-negotiable controls

- **Least privilege:** request only the Admin and Customer Account scopes required by
  the selected flow; re-check them on install and after scope changes.
- **Separate trust domains:** merchant Admin sessions, buyer Customer Account
  sessions, WebMCP calls, and server-to-Shopify calls must be independently
  authenticated and authorized.
- **No credential leakage:** tokens and client secrets remain server-side, encrypted
  at rest, redacted in logs, excluded from D1 snapshots/tool output, rotated on
  reinstall/revocation, and deleted or disabled on uninstall.
- **Webhook authenticity:** verify Shopify webhook HMACs over the raw body, reject
  replay/duplicate deliveries, and make handlers idempotent. Review the current
  [webhook subscription guidance](https://shopify.dev/docs/apps/build/webhooks/subscribe)
  and required compliance topics before public distribution.
- **Privacy lifecycle:** implement app-uninstalled cleanup plus Shopify's applicable
  customer-data request/redaction and shop-data redaction flows. Publish an accurate
  privacy policy, retention statement, support contact, and terms before any real
  customer data is accepted.
- **Refund boundary:** do not create off-platform refunds or store credits. Shopify's
  requirements say refunds must use the original payment processor and the approved
  Shopify path; direct processing remains a separate launch gate.
- **Consent and approval:** show item outcomes, fees, exchange differences, refund
  destination, policy reasons, and expiry before approval. Never auto-submit an
  optional paid method or a financial effect.
- **Fail closed:** missing buyer auth, uncertain provider response, policy mismatch,
  changed order/item versions, expired plan, ambiguous timeout, or duplicate key
  produces a structured error and no business mutation.
- **Isolation:** test two shops, two users, two orders, and colliding resource IDs;
  require neutral 404/UNAUTHORIZED responses without cross-tenant business or audit
  leakage.
- **Operations:** apply rate limits, timeouts, retry budgets, dead-letter/review
  states, alerts, backups, migration rollback plans, and a manual support path.

### Staged launch boundary

| Stage | Provider effect | Evidence required |
| --- | --- | --- |
| Challenge/demo | Synthetic local apply; Shopify development-store reads | Existing challenge tests and read-only Shopify evidence |
| Provider read pilot | Buyer-authenticated order, fulfillment, returnability, and calculation reads | Clean development-store browser proof, scope audit, no real customer data |
| Request-only pilot | One approved plan submits a merchant-reviewable request | Request idempotency, webhook reconciliation, duplicate/race/timeout tests, merchant owner sign-off |
| Processing capability | Merchant-approved Shopify return processing/refund/fulfillment | Separate written authorization, protected-data/compliance review, financial test matrix, rollback/reconciliation evidence |

Do not collapse these stages because a test mutation succeeds. A successful API
call is not proof that the policy, merchant authorization, financial effect, or
reconciliation behavior is safe.

## Five-merchant validation gates

No merchant interviews, usability participants, willingness-to-pay results, or
pre-sales are recorded in the current project. The result of this protocol must be
stored as dated, consented notes without customer data or credentials.

Recruit five independent Shopify merchants in the target segment. Speak with the
merchant or returns/support owner for approximately 20 minutes each. Ask about the
current workflow and recent concrete examples before showing the prototype. Do not
lead them with “AI” or a price.

| Gate | Questions / evidence | Pass threshold | Failure response |
| --- | --- | --- | --- |
| 1. Acute problem | How many hours per week go to returns/exchange exceptions? How often does one order require multiple decisions? What does the current workaround cost? | At least 4 of 5 report more than two hours/week, meaningful support load, or avoidable margin loss; at least 3 describe the multi-item conditional problem | Reframe to a narrower operational problem or stop |
| 2. Workflow fit and retention | Is this needed weekly? Which data and policy decisions are hard today? Would the team keep it after the first setup? | At least 4 of 5 have weekly/recurring use and name two concrete must-have outcomes beyond generic order lookup | Do not build a broad app; test another segment or wedge |
| 3. Safety and surface trust | Who must approve? What must be visible before submission? Would an authenticated customer-account flow be acceptable? | At least 4 of 5 accept page/merchant approval and explainable plans; zero require invisible autonomous refunds for the pilot | Keep the product read/request-only; reassess the segment |
| 4. Willingness to pay | What do they pay now? What would make this worth a monthly fee? Would they sign a paid pilot or letter of intent? | At least 3 of 5 name a concrete price above $15/month and at least 2 agree to a paid pilot/LOI after seeing the bounded demo | Do not fund the 10–16 week build; change buyer, pricing, or problem |
| 5. Distribution and design-partner commitment | Can they install/test on a dev or approved store? Who owns setup? Will they provide weekly feedback and a real workflow sample without PII? | At least 3 of 5 commit a named owner, a test store/window, and two feedback sessions; auth/data requirements are feasible for all five | Use a one-store learning pilot only or stop until distribution is real |

Record for each merchant: segment, monthly order volume band, return volume band,
current tools, exception examples, time/cost estimate, approval requirements,
requested integrations, price signal, pilot commitment, and the reason for any no.
Do not record names, order numbers, emails, customer addresses, access tokens, or
screen recordings containing personal data.

### Decision rule

Proceed to a request-only pilot only when all five gates pass, no merchant raises an
unresolved safety blocker, and the shopper-surface spike passes. If the total
interview signal is mixed, run a short landing-page/waitlist test and re-interview
before adding live Shopify effects. Compliments, waitlist clicks, or a single
friendly merchant are not proof of product-market fit.

## Milestones and exit criteria: 10–16 weeks

This is an execution range after the hackathon, not a deadline for the challenge
submission. Shopify API version availability, protected-data approval, store access,
and App Store review can extend it.

| Phase | Target | Work | Exit evidence |
| --- | --- | --- | --- |
| 0. Feasibility and validation | Week 0–1 | Complete five-merchant interviews; scaffold a disposable Shopify CLI app; verify current API version, distribution choice, buyer auth, and Customer Account/WebMCP surface | Five scored interviews, surface decision, scope list, and no unresolved auth contradiction |
| 1. Install and tenancy foundation | Weeks 1–3 | Shopify CLI app config; install/callback/session handling; shop identity; durable encrypted server storage; App Bridge/Admin shell; migrations and tenant guards | Two isolated dev shops in automated tests; reinstall/uninstall and scope-change tests; no token in client/logs |
| 2. Read-only provider path | Weeks 3–5 | Admin GraphQL and Customer Account adapters; normalized orders/fulfillments; policy/version snapshots; minimum-field responses; provider timeout/error states | Buyer sees only their order; development-store proof for fixture and a second synthetic shop; read audit and no-write assertion |
| 3. Plan and approval workflow | Weeks 5–8 | Preserve five tool contracts; move policy arithmetic behind provider-neutral interfaces; stage/plan/approval attribution; accessible customer surface; merchant queue | Browser tool capture, keyboard/zoom/axe checks, stale/expiry/policy tests, page approval required, no provider mutation during stage |
| 4. Request-only pilot | Weeks 8–11 | Implement the official merchant-reviewable request path; idempotency ledger; webhook HMAC/dedupe; outbox and reconciliation; merchant review status | One approved request in an owner-approved dev/pilot store, exactly once; duplicate, retry, timeout, and ambiguous-result tests; no direct refund/fulfillment |
| 5. Pilot hardening | Weeks 10–13 | On-call/runbook, redacted telemetry, retention/deletion, rate limits, support path, migration/backup drills, five design-partner onboarding | Three or more merchants complete the target workflow; error/support metrics within agreed bounds; privacy and security review signed off |
| 6. Public distribution readiness | Weeks 13–16 | Listing, screenshots/video, pricing/Billing API if charging, privacy/terms/support pages, compliance webhooks, App Store quality checks, public CI and deployment | All public requirements pass in a clean environment; owner approves submission; Shopify review submitted only after the release candidate is frozen |

The phases overlap only when their exit evidence is complete. If the Customer Account
surface is blocked, pause downstream work rather than hiding the gap behind a generic
hosted page or a client credential.

## Test and evidence plan

The challenge test suite is a foundation, not production evidence. Add a separate
provider/app test layer while retaining the deterministic policy tests.

### Contracts and policy

- Assert exactly the five tools and no approval/reject tool.
- Keep `additionalProperties: false` at every schema object and align money,
  version, idempotency, enum, and item-uniqueness constraints with the server parser.
- Test integer-minor-unit arithmetic, zero/exact caps, negative/overprecision
  rejection, exchange fallback, free/paid method choice, deadline boundaries, and
  policy/order/item/plan guards.
- Assert tool annotations and descriptions state the current authenticated workspace,
  authoritative policy, staging-only behavior, page approval, and synthetic/request
  boundaries accurately.

### Authentication and tenancy

- OAuth/token-exchange state, HMAC, redirect, session expiry, reinstall, uninstall,
  scope changes, and incognito/third-party-cookie behavior.
- Buyer Customer Account discovery, token expiry, customer/order ownership, and
  request authorization.
- Two-shop isolation for every read, stage, plan, request, cache, background job,
  audit event, idempotency key, and error response.
- Resource-ID substitution tests proving that a valid order/plan ID from another
  shop cannot select business state.

### Provider and workflow integration

- Read-only Admin GraphQL and Customer Account API fixtures with pinned API version,
  schema validation, rate-limit handling, timeout, partial response, and provider
  error cases.
- Stage has no provider side effect. Approval is an ordinary page action and records
  actor, timestamp, plan version, and captured source versions.
- Request-only apply requires an approved unchanged plan, current policy/order/item
  versions, an unexpired plan, and a unique key.
- Duplicate same-key, duplicate different-key, concurrent request, stale-plan,
  changed-policy, expired-plan, rejected-plan, and injected mid-batch failure tests
  must prove no partial local or provider effect.
- Webhook HMAC, replay, dedupe, out-of-order delivery, uninstall, redaction, and
  reconciliation tests.

### Browser and accessibility

- Playwright on a clean authenticated development context with unique actor headers;
  capture actual `registerTool` descriptors and execute closures, not only visible
  text.
- Invoke all five tools in order and assert DOM/tool state synchronization after each
  call. Verify apply-before-approval fails and page approval is the only approval
  path.
- Repeat apply and confirm a visible duplicate result with no second request.
- Test ordinary browser behavior without `document.modelContext`, keyboard-only
  review, visible focus, landmarks/headings/labels/live-region errors, 200% zoom and
  reflow, reduced motion, no unintended horizontal overflow, and a direct axe scan.

### Operational release evidence

- No real credentials in CI; provider tests use redacted fixtures or an explicitly
  approved development-store environment.
- Migration rollback, backup/restore, secret rotation, app uninstall cleanup, rate
  limit behavior, provider outage, and support escalation drills.
- Public clean install from the Shopify install link, incognito Admin load, buyer
  sign-in, and uninstall/reinstall.
- Record exact app version, API version, scopes, deployment SHA, schema migration,
  test result, and known limitations for every release candidate.

## Kill and pivot criteria

Stop or narrow the product when any of these conditions persists:

- Fewer than 3 of 5 merchants report an acute recurring problem.
- Fewer than 3 of 5 provide a concrete willingness-to-pay signal, or fewer than 2
  commit to a paid pilot/LOI.
- Fewer than 3 of 5 can supply a feasible test store, named owner, and recurring
  workflow without exposing personal customer data.
- The selected customer-account surface cannot securely run the review/WebMCP flow,
  and a signed hosted handoff cannot preserve the same safety and accessibility
  guarantees.
- Protected-customer-data, privacy, webhook, or scope approval is unavailable for
  the required workflow.
- A request-only pilot cannot be made exactly-once and reconcilable within eight
  weeks of focused implementation; cut the scope or partner rather than add
  autonomous side effects.
- Merchants see no meaningful incremental value over Shopify's native tools or their
  existing returns app once the demo's synthetic novelty is removed.
- Unit economics cannot support hosting, support, API usage, and Shopify Billing at
  a price merchants accept. Do not choose a price before the five interviews.

A failed gate should produce a documented pivot question—for example, merchant-side
exception triage instead of shopper self-service—not a silent expansion of scopes or
side effects.

## Decisions required before implementation

These are explicit owner/product decisions, not assumptions to make in code:

1. Which five-merchant segment and named recruiting channel will be used?
2. Is the first pilot one owner store, several stores in one eligible organization,
   or a public-distribution app?
3. Which Customer Account surface is permitted and technically able to register the
   tools?
4. What is the minimum request-only Shopify scope, and who approves protected-data
   access?
5. Which merchant policy fields are authoritative when Shopify data and merchant
   configuration disagree?
6. What is the retention/deletion period for order, plan, request, and audit data?
7. What price, support promise, and Shopify Billing model are acceptable after the
   interview evidence?
8. Who owns incident response and the manual fallback when a provider request is
   ambiguous?

Until these decisions and the five validation gates are closed, the correct product
status is **challenge demo / validate next**, not “production-ready Shopify app.”

## Sources

### Project evidence

- [README](../README.md)
- [Shopify path](SHOPIFY_PATH.md)
- [Shopify MCP discovery and capability gaps](SHOPIFY_MCP_DISCOVERY.md)
- [Shopify 10x verification](TEN_X_VERIFICATION.md)
- [Public release audit](PUBLIC_RELEASE_AUDIT.md)
- [Owner gates](OWNER_GATES.md)

### Shopify documentation

- [WebMCP tools](https://shopify.dev/docs/api/web-mcp)
- [About app distribution](https://shopify.dev/docs/apps/launch/distribution)
- [App Store requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements)
- [Customer Account API](https://shopify.dev/docs/api/customer/latest)
- [Build self-serve returns](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-self-serve-returns)
- [Build for return management](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-return-management)
- [Manage exchanges](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/manage-exchanges)
- [Manage webhook subscriptions](https://shopify.dev/docs/apps/build/webhooks/subscribe)

### Adjacent competitor reference

- [Sodium](https://sodium.result.dev/)
