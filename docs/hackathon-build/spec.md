# Technical Spec

## Overview

The existing Vinext/React Site becomes an identity-partitioned workflow application backed by Sites D1. Client-side WebMCP registrations call server routes; they never own authoritative state. Server services derive the workspace from trusted Sites headers, initialize deterministic synthetic records, apply versioned policy, and write state plus audit evidence atomically.

## Stack

- Vinext 1 / Next 16 route handlers / React 19
- `@openai/sites-vite-plugin` and private Sites hosting
- Cloudflare D1 binding `DB`
- Drizzle schema and generated SQLite migrations
- Raw prepared D1 statements for workflow operations
- Vitest for policy and service-contract tests
- WebMCP `document.modelContext.registerTool`

## Architecture

### Identity Boundary

Every server route obtains `workspaceId` from `oai-authenticated-user-id`. Email/full name are optional display-only fields. Production requests without the trusted ID fail closed; local development may use a clearly labeled local identity only on localhost.

Implements: `prd.md > Epic 1`, `Epic 3`, `Epic 6`.

### D1 Repository

`db/schema.ts` defines the five authoritative tables. `lib/repository.ts` owns initialization, queries, prepared statements, batches, ownership filters, optimistic versions, and idempotency checks. No route reads `env.DB` directly outside the database helper.

Implements: all PRD epics.

### Policy Engine

`lib/policy.ts` exports pure functions with explicit clock input and `policyVersion`. Rules classify an intake request into allowed reminder, cooldown, manual escalation, ready/no-action, or unsupported/block. Results always contain `ruleId`, rationale, action, and blocked reason.

Implements: `prd.md > Epic 2`, `Epic 4`.

### Workflow Service

`lib/workflow.ts` orchestrates queue reads, staging, page decisions, approved application, reset, and inbound completion. It validates schemas, ownership, expected versions, transitions, and idempotency before a D1 batch. Route handlers translate domain errors into structured HTTP responses.

Implements: `prd.md > Epic 1` through `Epic 6`.

### Client Workspace And WebMCP

`app/page.tsx` loads a workspace snapshot, renders queue/batch/history/timeline, invokes UI-only decisions and demo controls, and registers exactly four tools. Successful tool results replace page state from the server response so the visible page cannot drift from the agent result.

Implements: all PRD epics.

## File Structure

```text
app/
  api/workspace/route.ts          # queue snapshot and audit-producing read
  api/recovery/route.ts           # stage, inspect, approve/reject, apply
  api/demo/route.ts               # UI-only reset and inbound completion
  page.tsx                        # staff workspace and WebMCP registrations
  globals.css                     # responsive, accessible product styling
db/
  env.d.ts                        # typed DB binding
  index.ts                        # D1 access helper
  schema.ts                       # authoritative relational schema
drizzle/                          # generated and inspected migrations
lib/
  auth.ts                         # trusted Sites identity
  contracts.ts                    # shared API/WebMCP types
  policy.ts                       # pure versioned deterministic rules
  repository.ts                   # workspace-scoped D1 operations
  workflow.ts                     # domain orchestration and validation
tests/
  policy.test.ts                  # seeded rule matrix
  workflow.test.ts                # isolation/version/idempotency contracts
docs/hackathon-build/             # durable product and build truth
```

## Data Flow

1. A page or tool calls a same-origin API without supplying identity.
2. The route reads the authenticated user header and resolves a workspace.
3. The repository creates the deterministic seed on first use if that workspace has no requests.
4. The workflow validates inputs and expected revisions.
5. Policy evaluates the request snapshot with an explicit time.
6. The repository executes one D1 batch for all state and audit writes.
7. The route returns the structured domain result plus an updated workspace snapshot.
8. The client renders that response and adds no authoritative browser-only mutation.

## Data Model

### `intake_requests`

Composite primary key `(workspace_id, id)`. Stores status, missing step, stall/outreach timestamps, outreach count, version, and update timestamp. Queue index: `(workspace_id, status, stalled_since)`.

### `recovery_batches`

Composite primary key `(workspace_id, id)`. Stores draft/approved/rejected/applied status, captured queue revision, batch version, creator/approver/rejector attribution, decision timestamps, and rejection reason. Index: `(workspace_id, status, created_at)`.

### `recovery_actions`

Composite primary key `(workspace_id, id)`. Stores batch/request references, captured request version, rule ID/version, action, rationale, preview, status, and unique workspace idempotency key.

### `audit_events`

Composite primary key `(workspace_id, id)`. Stores ordered event sequence, event/actor/tool/entity fields, safe JSON details, and timestamp. Index: `(workspace_id, created_at)` plus sequence tie-breaker.

### `inbound_events`

Composite primary key `(workspace_id, id)`. Stores request reference, synthetic event type/payload, and unique workspace event key.

## API Contracts

### `GET /api/workspace`

Query `audit=tool` only for `get_queue_summary`; ordinary page refreshes use `audit=none`. Returns `{ queueRevision, summary, requests, batches, auditEvents, generatedAt, readOnly }`.

### `POST /api/recovery`

Discriminated `operation`:

- `stage`: `{ expectedQueueRevision, requestIds?, idempotencyKey }`
- `inspect`: `{ batchId }`
- `approve`: `{ batchId, expectedBatchVersion }` (page only)
- `reject`: `{ batchId, expectedBatchVersion, reason? }` (page only)
- `apply`: `{ batchId, expectedBatchVersion, idempotencyKey }`

Returns the requested structured result and an updated workspace snapshot.

### `POST /api/demo`

Page-only `operation`:

- `reset`: `{ idempotencyKey }`
- `completeInbound`: `{ requestId, eventKey }`

Returns the updated workspace snapshot and a clear duplicate/stale outcome.

## WebMCP Contracts

- `get_queue_summary({})`: read-only annotation; calls the audited queue read.
- `stage_recovery_plan({ expectedQueueRevision, requestIds? })`: creates draft state only.
- `get_recovery_batch({ batchId })`: read-only annotation; returns one owned batch.
- `apply_approved_recovery_batch({ batchId, expectedBatchVersion })`: applies simulated actions only after page approval.

No tool registers approval, rejection, reset, inbound simulation, or real communication.

## Policy Rules

- `IR-POL-001`: request stalled at least 24 hours with no prior outreach → one appropriate reminder may be staged.
- `IR-POL-002`: prior reminder is inside the 48-hour cooldown → blocked until the cooldown expires.
- `IR-POL-003`: consent signature after prior outreach → manual staff review; never automatic reminder.
- `IR-POL-004`: ready or waiting-on-staff status → no recovery action.
- `IR-POL-005`: unknown/missing administrative step → blocked as unsupported.

Every apply re-evaluates the current request with the same policy version and rejects a changed outcome.

## External APIs And Dependencies

- [WebMCP](https://github.com/webmachinelearning/webmcp) for browser tool registration.
- [Cloudflare D1](https://developers.cloudflare.com/d1/) through the Sites logical `DB` binding.
- [Drizzle ORM](https://orm.drizzle.team/docs/overview) for schema/migration generation.
- No production API, model API, message provider, or patient-data source.

## AI Usage

ChatGPT chooses among explicit WebMCP tools and summarizes structured results. It does not author policy, approve a batch, decide clinical risk, or generate unrestricted action payloads. Codex implements and verifies the repository-defined contracts.

## Risks And Verification

- **Binding/runtime risk:** prove D1 locally and in the first private deployment before broad UI work.
- **Concurrency risk:** expected queue/request/batch versions and one-batch writes reject stale operations.
- **Retry risk:** unique workspace idempotency keys convert retries into visible duplicates.
- **Partial-write risk:** all related mutations use a D1 batch after validation.
- **Identity risk:** every query includes workspace ID obtained only from trusted server headers.
- **Demo drift:** deterministic reset and repository-held demo instructions make the story replayable.

## Demo And Submission Flow

Read → stage → page inspect/approve → agent apply → duplicate rejection → synthetic inbound completion → request history/timeline. Capture three screenshots: initial queue, approved batch, and ready-for-review outcome. Record a three-minute voiceover explaining the human-control boundary and how Codex/WebMCP are used.
