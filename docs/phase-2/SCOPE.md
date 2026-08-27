# Phase 2 — Synthetic Operational Readiness and WebMCP Challenge Preparation

## Objective

Turn the verified private demonstration into a repeatable, recoverable synthetic workspace and a judge-ready WebMCP Challenge handoff without expanding the product's authority or data boundary.

## Success gate

Phase 2 succeeds when:

1. A local Miniflare D1 source is migrated and populated with deterministic synthetic records covering every durable table.
2. The source is serialized to a versioned logical backup file, restored into a separate migrated D1 database, and verified with matching content and schema digests.
3. D1-compatible logical integrity, clinic row isolation, and corruption detection pass.
4. The repository documents incident containment, rollback, restore validation, and demo rehearsal.
5. Keyboard, narrow-screen, reduced-motion, unsupported-WebMCP, loading, empty, and error behavior are validated or explicitly bounded.
6. Tests, type-check, lint, production build, production dependency audit, and sensitive-data checks pass.
7. The private deployment exposes exactly the four approved WebMCP tools and the read-only tool still visibly updates the ordinary page.
8. The repository contains current challenge requirements, a concise demo script, evidence inventory, and an owner-gated release checklist.

## Fixed invariants

- Data remains deterministic and synthetic.
- The hosted D1 database is not exported, copied, or changed by the drill.
- The Site and repository remain private.
- Approval, rejection, reset, and synthetic inbound completion remain page-only.
- No fifth WebMCP tool is added.
- No integration, real outbound action, clinical inference, or real-data onboarding is introduced.
- Devpost rules acknowledgement, repository licensing and visibility, judge access, video publication, and submission require explicit owner action.

## Current challenge boundary

Official Devpost data fetched on 2026-08-27 identifies **The WebMCP Challenge** (`webmcp`) as the active OpenAI event. Submissions are open from August 25, 2026 at 11:00 a.m. Pacific Time through September 3, 2026 at 1:00 p.m. Pacific Time. Intake Rescue's first commit is dated August 26, 2026, within the submission period, so the project is documented as new for this challenge.

The current Devpost state still records `rules_acknowledged: false`. Until the owner explicitly agrees, Phase 2 creates no `devpost-submission.md` and performs no Devpost write. Challenge rules require a judge-accessible live URL, a public repository with a visible open-source license, and a public YouTube demo shorter than three minutes. Each access, license, publication, and submission step remains owner-gated.
