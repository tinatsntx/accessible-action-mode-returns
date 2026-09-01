# WebMCP Challenge Submission Checklist

## Current evidence status

Synthetic execution proof and Shopify live proof are separate. The synthetic workflow remains the only verified end-to-end execution path. Shopify Levels 1–2 read-only proof passed against the owner-selected `AAM Returns Test` Dev store using fictional order `AAM-2048`; all staging and apply behavior remains isolated local simulation. On 2026-08-31, public Site version 7 at private source SHA `beba2b6d8fad24a6dd482f8d3878111177a64194`, clean Apache-2.0 public repository SHA `252414e5cec3a668eab6ea9436d10465449d74b9`, and the corrected 2:48 public YouTube video were published and verified. The current release passed 109 Vitest tests, 2 Playwright tests, typecheck, lint, build, production audit, public CI, accessibility checks, sensitive-data scans, and authenticated/anonymous Site smoke checks. Five corrected screenshots and a paste-ready Devpost draft are prepared. Devpost remains unsubmitted, and Shopify Levels 3–4 were not attempted. See [TEN_X_VERIFICATION.md](TEN_X_VERIFICATION.md) and [PUBLIC_RELEASE_AUDIT.md](PUBLIC_RELEASE_AUDIT.md).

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

- [x] Live URL works
- [x] ChatGPT in-app browser discovers all five tools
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

- [x] Public GitHub repository (clean public snapshot; the private development history is not the publication target)
- [x] Open-source license visible (Apache-2.0)
- [x] README contains setup and demo instructions
- [x] Source code and submission screenshots present
- [x] No secrets
- [x] No sensitive files
- [x] Commit history proves challenge-period work
- [x] Provenance explains Intake Rescue reuse
- [x] Exact release commit recorded: `252414e5cec3a668eab6ea9436d10465449d74b9`

The public snapshot passed local and independent secret, sensitive-file, link, and build scans before publication.

## Live site

- [x] Judge-accessible public page
- [x] Cold load tested
- [x] Anonymous edge boundary tested (`200` page, `401` protected APIs)
- [x] Stable synthetic seed
- [x] Reset works
- [x] Unsupported-WebMCP explanation
- [x] Release version recorded: public Site version 7 at `beba2b6d8fad24a6dd482f8d3878111177a64194`
- [x] Owner-authenticated in-app-browser journey: `AAM-2048`, exactly five live descriptors, page-only approval, one simulated apply, duplicate rejection, no console errors
- [ ] Must remain available through judging

## Video

- [x] Under three minutes (corrected master verified at 2:48)
- [x] Publicly visible on YouTube: `https://www.youtube.com/watch?v=SdPH6nQEkvc`
- [x] Audio explains product and WebMCP use
- [x] Product and five-tool-ready state are visible in the first 15 seconds
- [x] No copyrighted music
- [x] No unapproved third-party trademarks
- [x] No personal notifications, credentials, or local paths
- [x] Accessibility claim is accurate
- [x] Logged-out playback tested (`200`, `playabilityStatus=OK`, `isUnlisted=false`)

## Devpost description

- [x] Explains why WebMCP is load-bearing
- [x] Explains improved user experience
- [x] Explains what shopper and agent do together
- [x] Explains implementation briefly
- [x] States synthetic and simulated boundaries
- [x] States future Shopify product path accurately
- [x] Avoids unsupported million-user or disability claims
- [x] Links live site, repository, and video

## Final

- [x] Owner approves license
- [x] Owner approves public repository
- [x] Owner approves public site
- [x] Publish the corrected YouTube video after final action-time confirmation
- [ ] Owner approves final Devpost submission
- [ ] Submit by 11:00 a.m. Central
- [ ] Freeze all judged assets
