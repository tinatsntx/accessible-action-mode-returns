# WebMCP Challenge Submission Checklist

## Current evidence status

Synthetic execution proof and Shopify live proof are separate. The synthetic workflow remains the only verified end-to-end execution path. On 2026-08-30, Shopify Levels 1–2 read-only proof passed against the owner-selected `AAM Returns Test` Dev store (`shop.plan.partnerDevelopment = true`) using fictional test order `AAM-2048`, and the dual-source build was deployed to the owner-only private Site. On 2026-08-31, private Site version 6 at exact source SHA `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457` passed a complete owner-authenticated in-app-browser journey for `AAM-2048`: the page exposed exactly five live WebMCP descriptors; read Shopify-authoritative order/options; staged the exact hero plan; rejected apply before ordinary-page approval; applied once in `simulated_only` mode after approval; rejected a duplicate with no second effect; and produced no console errors. GitHub Actions run `33401292677` also passed install, typecheck, lint, 87 Vitest tests, 2 Playwright tests, and build at that exact SHA. A corrected narrated 2:48 video is saved as private YouTube draft `SdPH6nQEkvc` with its custom thumbnail, English captions, audience setting, and platform checks complete. Five corrected synthetic screenshots and a paste-ready Devpost draft are prepared. Do not infer public access, a clean-session judge smoke, public YouTube publication, final Devpost submission, or Shopify Level 3–4 proof from this checklist. See [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md) and [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md).

## Verified Shopify evidence — 2026-08-30

- [x] Dev-store safety gate passed for `AAM Returns Test` (`partnerDevelopment = true`)
- [x] Fictional, test-only, paid, fulfilled order `AAM-2048` contains the three-item hero fixture
- [x] Read-only `returnableFulfillments` and `returnCalculate` reads completed
- [x] Jacket refund calculated as `$74.00`
- [x] Stone shoes size-9 exchange calculated at `$0.00` difference
- [x] Coffee maker keep outcome represented
- [x] Exactly five vendor-neutral WebMCP tools remain; no approval/reject tool is exposed
- [x] Shopify read source is separated from local simulated apply
- [x] No live return, refund, label, fulfillment, exchange, or `returnProcess` operation occurred
- [ ] Level 3 request/return mutation
- [ ] Level 4 live processing, fulfillment, or financial operation

## Official timing

- Submission closes September 3, 2026 at 1:00 p.m. Pacific / 3:00 p.m. Central.
- Internal target: September 3 at 11:00 a.m. Central.
- After the deadline, do not modify the submitted Devpost materials, repository, or live site during judging unless officially permitted.

## Eligibility and registration

- [x] Registered for The WebMCP Challenge
- [x] Official rules reviewed
- [ ] Submission belongs to the owner/team
- [ ] No conflicting sponsored development

## Product

- [ ] Live URL works
- [ ] ChatGPT in-app browser discovers all five tools
- [ ] Chrome 149+ WebMCP path works
- [x] Ordinary no-agent path works locally
- [x] No real customer data
- [x] No real external side effects
- [x] Tool descriptions match actual behavior
- [x] Read-only annotations are accurate
- [x] Page approval is required
- [x] Duplicate apply rejected
- [x] Stale apply rejected
- [x] Accessible plan review works locally

## Repository

- [ ] Public GitHub repository (clean public snapshot; the private development history is not the publication target)
- [ ] Open-source license visible
- [x] README contains setup and demo instructions
- [x] Source code and submission screenshots present
- [ ] No secrets
- [ ] No sensitive files
- [x] Commit history proves challenge-period work
- [x] Provenance explains Intake Rescue reuse
- [ ] Exact release commit recorded

The current release tree passed a local secret and sensitive-file scan. Keep these repository gates open until the clean snapshot is assembled, scanned, and approved.

## Live site

- [ ] Judge-accessible
- [ ] Cold load tested
- [ ] Clean-session tested
- [ ] Stable synthetic seed
- [ ] Reset works
- [ ] Unsupported-WebMCP explanation
- [x] Release version recorded: private Site version 6 at `2e8fd0a7f36667db76eeba0f39960b4fa1e0c457`
- [x] Owner-authenticated in-app-browser journey: `AAM-2048`, exactly five live descriptors, page-only approval, one simulated apply, duplicate rejection, no console errors
- [ ] Must remain available through judging

## Video

- [x] Under three minutes (corrected master verified at 2:48)
- [ ] Publicly visible on YouTube
- [x] Audio explains product and WebMCP use
- [x] Product and five-tool-ready state are visible in the first 15 seconds
- [x] No copyrighted music
- [x] No unapproved third-party trademarks
- [x] No personal notifications, credentials, or local paths
- [x] Accessibility claim is accurate
- [ ] Logged-out playback tested

## Devpost description

- [x] Explains why WebMCP is load-bearing
- [x] Explains improved user experience
- [x] Explains what shopper and agent do together
- [x] Explains implementation briefly
- [x] States synthetic and simulated boundaries
- [x] States future Shopify product path accurately
- [x] Avoids unsupported million-user or disability claims
- [ ] Links live site, repository, and video

## Final

- [ ] Owner approves license
- [ ] Owner approves public repository
- [ ] Owner approves public site
- [ ] Publish the corrected YouTube draft after final action-time confirmation
- [ ] Owner approves final Devpost submission
- [ ] Submit by 11:00 a.m. Central
- [ ] Freeze all judged assets
