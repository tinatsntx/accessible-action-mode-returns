# Intake Rescue Demo Guide

## Live private demo

- Site: <https://intake-rescue.tinatsntx.chatgpt.site/>
- Repository: <https://github.com/tinatsntx/intake-rescue>
- Access: owner-only. Both links remain private unless the owner explicitly changes access.
- Data: deterministic synthetic requests only. Applying a batch records simulated outreach and never contacts an external system.

Open the Site in ChatGPT's in-app browser. The ordinary page is the human-control surface; ChatGPT uses the four registered WebMCP tools.

## Reproducible demo path

1. On the page, choose **Reset synthetic demo** so the workspace starts with six deterministic requests.
2. Ask ChatGPT: “Call `get_queue_summary` and summarize the queue.” Keep the returned `queueRevision`.
3. Ask ChatGPT: “Call `stage_recovery_plan` with the current queue revision.” The page should immediately show a draft with three proposed simulated actions and one blocked request.
4. Ask ChatGPT to call `get_recovery_batch` with the returned `batchId`. Inspect the captured request versions, policy rule IDs, rationale, preview, and blocked reason.
5. Choose **Approve plan** on the ordinary page. The page should record the signed-in staff identity, decision time, and batch version. No approval WebMCP tool exists.
6. Ask ChatGPT to call `apply_approved_recovery_batch` with the `batchId` and current `expectedBatchVersion`. The page should show three simulated actions and an applied batch. Repeating the call should fail visibly as a duplicate.
7. On the page, choose **Complete IR-1047 inbound**. The queue should move that request from **Stalled** to **Ready for staff review**. Repeating the same inbound event should fail visibly as a duplicate.

If the queue or batch changes between steps, reuse the current revision/version from the latest structured result. Stale inputs are expected to fail atomically.

## Human-control boundary

ChatGPT may read, stage a draft, inspect it, and apply an already approved unchanged batch. Only the signed-in staff member can approve, reject, reset the demo, or create the synthetic inbound completion from the page. Deterministic `intake-recovery-v1` rules—not model judgment—decide what may be proposed and applied.

## Three-minute story

- **0:00–0:25 — The problem.** A request for behavioral-health care can disappear in administrative gaps. Intake Rescue keeps every synthetic request visible without making clinical judgments.
- **0:25–0:55 — Read the queue.** Invoke `get_queue_summary`. Point out the structured D1 result and the ordinary page recording the same read.
- **0:55–1:30 — Stage explainable recovery.** Invoke `stage_recovery_plan`, then inspect the draft. Show explicit rule IDs, three allowed reminders, one manual-review block, and zero outbound messages.
- **1:30–1:55 — Staff decides.** Approve on the ordinary page. Show the attributable decision and explain that no approval tool exists.
- **1:55–2:25 — Apply safely.** Invoke `apply_approved_recovery_batch`, then repeat it. Show the successful simulated actions followed by the visible duplicate rejection.
- **2:25–2:50 — Complete the loop.** Use the page-only inbound control, show `IR-1047` move to ready, and replay the event to show idempotent rejection.
- **2:50–3:00 — Close.** Every state is durable and user-isolated; every action is explainable and attributable. Real data, real outreach, and production integrations remain deliberately excluded.

## Evidence

- [Staged recovery plan](screenshots/01-staged-plan.png)
- [Attributable approval](screenshots/02-approved-batch.png)
- [Recovered queue and activity](screenshots/03-recovered-queue.png)
- [Full verification record](VERIFICATION.md)

## Devpost handoff gate

The technical story and evidence are ready for OpenAI's current **The WebMCP Challenge** on Devpost. Submissions close September 3, 2026 at 1:00 p.m. Pacific Time. The official `devpost-submission.md` has not been created because the repository state records `rules_acknowledged: false`. Review and acknowledge the official rules before drafting. The required public repository and license, judge access, public YouTube video, and final submission are separate owner gates; nothing has been sent.
