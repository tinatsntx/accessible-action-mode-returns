# WebMCP Challenge Submission Checklist

## Current evidence status

Synthetic execution proof and Shopify live proof are separate. The synthetic workflow remains the only verified end-to-end execution path. On 2026-08-30, Shopify Levels 1–2 read-only proof passed against the owner-selected `AAM Returns Test` Dev store (`shop.plan.partnerDevelopment = true`) using fictional test order `AAM-2048`, and the dual-source build was deployed to the owner-only private Site. Do not infer CI, public release, or Level 3–4 proof from this checklist. See [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md) and [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md). All public-release owner gates below remain unchecked.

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

- [ ] Registered for The WebMCP Challenge
- [ ] Official rules reviewed
- [ ] Submission belongs to the owner/team
- [ ] No conflicting sponsored development

## Product

- [ ] Live URL works
- [ ] ChatGPT in-app browser discovers all five tools
- [ ] Chrome 149+ WebMCP path works
- [ ] Ordinary no-agent path works
- [ ] No real customer data
- [ ] No real external side effects
- [ ] Tool descriptions match actual behavior
- [ ] Read-only annotations are accurate
- [ ] Page approval is required
- [ ] Duplicate apply rejected
- [ ] Stale apply rejected
- [ ] Accessible plan review works

## Repository

- [ ] Public GitHub repository
- [ ] Open-source license visible
- [ ] README contains setup and demo instructions
- [ ] Source code and assets present
- [ ] No secrets
- [ ] No sensitive files
- [ ] Commit history proves challenge-period work
- [ ] Provenance explains Intake Rescue reuse
- [ ] Exact release commit recorded

## Live site

- [ ] Judge-accessible
- [ ] Cold load tested
- [ ] Clean-session tested
- [ ] Stable synthetic seed
- [ ] Reset works
- [ ] Unsupported-WebMCP explanation
- [ ] Release version recorded
- [ ] Must remain available through judging

## Video

- [ ] Under three minutes
- [ ] Publicly visible on YouTube
- [ ] Audio explains product and WebMCP use
- [ ] Product works in first 15 seconds
- [ ] No copyrighted music
- [ ] No unapproved third-party trademarks
- [ ] No personal notifications, credentials, or local paths
- [ ] Accessibility claim is accurate
- [ ] Logged-out playback tested

## Devpost description

- [ ] Explains why WebMCP is load-bearing
- [ ] Explains improved user experience
- [ ] Explains what shopper and agent do together
- [ ] Explains implementation briefly
- [ ] States synthetic and simulated boundaries
- [ ] States future Shopify product path accurately
- [ ] Avoids unsupported million-user or disability claims
- [ ] Links live site, repository, and video

## Final

- [ ] Owner approves license
- [ ] Owner approves public repository
- [ ] Owner approves public site
- [ ] Owner approves public video
- [ ] Owner approves final Devpost submission
- [ ] Submit by 11:00 a.m. Central
- [ ] Freeze all judged assets
