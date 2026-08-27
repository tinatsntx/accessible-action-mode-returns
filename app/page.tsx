'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ApiFailure, AuditEvent, ClinicCapability, RecoveryBatch, WorkspaceSnapshot } from '@/lib/contracts';

type ToolStatus = 'checking' | 'ready' | 'unsupported' | 'error';
type Notice = { kind: 'success' | 'error'; message: string } | null;

class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    cache: 'no-store',
  });
  const payload = (await response.json()) as T | ApiFailure;
  if (!response.ok) {
    const failure = payload as ApiFailure;
    throw new ApiError(failure.error?.code ?? 'request_failed', failure.error?.message ?? 'The request failed.');
  }
  return payload as T;
}

function formatClock(iso: string) {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(new Date(iso));
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

function statusLabel(status: string) {
  return status.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function eventTitle(event: AuditEvent) {
  const labels: Record<string, string> = {
    workspace_seeded: 'Synthetic workspace created',
    queue_read: 'Agent read the recovery queue',
    batch_read: 'Agent inspected a recovery batch',
    recovery_plan_staged: 'Agent staged a recovery plan',
    recovery_batch_approved: 'Staff approved the recovery batch',
    recovery_batch_rejected: 'Staff rejected the recovery batch',
    simulated_outreach_recorded: 'Simulated outreach recorded',
    staff_review_staged: 'Request moved to staff review',
    recovery_batch_applied: 'Agent applied the approved batch',
    synthetic_inbound_completed: 'Synthetic intake completion received',
    demo_reset: 'Staff reset the synthetic demo',
    workflow_rejected: 'Workflow attempt rejected',
  };
  return labels[event.eventType] ?? statusLabel(event.eventType);
}

function actorLabel(actorId: string, currentActorId: string) {
  return actorId === currentActorId ? 'Current signed-in staff' : `Actor ${actorId.slice(0, 8)}…`;
}

export default function Home() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toolStatus, setToolStatus] = useState<ToolStatus>('checking');
  const [notice, setNotice] = useState<Notice>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const acceptWorkspace = useCallback((next: WorkspaceSnapshot) => {
    setWorkspace(next);
  }, []);

  const refresh = useCallback(async () => {
    const next = await apiRequest<WorkspaceSnapshot>('/api/workspace');
    acceptWorkspace(next);
    return next;
  }, [acceptWorkspace]);

  useEffect(() => {
    void Promise.resolve()
      .then(refresh)
      .catch((error: unknown) => setLoadError(error instanceof Error ? error.message : 'The workspace could not load.'))
      .finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    if (!document.modelContext) {
      queueMicrotask(() => setToolStatus('unsupported'));
      return;
    }

    const controller = new AbortController();
    const register = async () => {
      const runToolCall = async <T,>(call: () => Promise<T>) => {
        try {
          return await call();
        } catch (error) {
          try {
            acceptWorkspace(await apiRequest<WorkspaceSnapshot>('/api/workspace'));
          } catch {
            // Preserve the original operation failure when the follow-up refresh also fails.
          }
          if (error instanceof ApiError) throw new Error(`${error.code}: ${error.message}`);
          throw error;
        }
      };
      await Promise.all([
        document.modelContext!.registerTool(
          {
            name: 'get_queue_summary',
            title: 'Get queue summary',
            description: 'Read the current synthetic Intake Rescue queue. Returns the queue revision, counts, exact missing administrative steps, and next policy-allowed actions. This is read-only and never contacts a patient.',
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            annotations: { readOnlyHint: true, untrustedContentHint: true },
            execute: async () => {
              const next = await apiRequest<WorkspaceSnapshot>('/api/workspace?audit=tool');
              acceptWorkspace(next);
              return { queueRevision: next.queueRevision, summary: next.summary, requests: next.requests, generatedAt: next.generatedAt, readOnly: true };
            },
          },
          { signal: controller.signal },
        ),
        document.modelContext!.registerTool(
          {
            name: 'stage_recovery_plan',
            title: 'Stage recovery plan',
            description: 'Create a synthetic draft recovery batch for the current queue revision. Deterministic rules decide every proposed or blocked action. Staging does not approve, send, or apply anything.',
            inputSchema: {
              type: 'object',
              properties: {
                expectedQueueRevision: { type: 'string', description: 'The exact queueRevision returned by get_queue_summary.' },
                requestIds: { type: 'array', minItems: 1, maxItems: 20, uniqueItems: true, items: { type: 'string' }, description: 'Optional fictional request IDs. Omit to evaluate all stalled requests.' },
              },
              required: ['expectedQueueRevision'],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: false, untrustedContentHint: true },
            execute: async (rawInput) => {
              const input = rawInput as { expectedQueueRevision: string; requestIds?: string[] };
              const scope = input.requestIds?.slice().sort().join('_') || 'all';
              const result = await runToolCall(() => apiRequest<{ batch: RecoveryBatch; workspace: WorkspaceSnapshot }>('/api/recovery', {
                method: 'POST',
                body: JSON.stringify({ operation: 'stage', expectedQueueRevision: input.expectedQueueRevision, requestIds: input.requestIds, idempotencyKey: `stage_${input.expectedQueueRevision}_${scope}` }),
              }));
              acceptWorkspace(result.workspace);
              return { batch: result.batch, currentQueueRevision: result.workspace.queueRevision, stagedOnly: true, requiresPageApproval: true };
            },
          },
          { signal: controller.signal },
        ),
        document.modelContext!.registerTool(
          {
            name: 'get_recovery_batch',
            title: 'Get recovery batch',
            description: 'Read one synthetic recovery batch, including proposed actions, blocked requests, policy rule IDs, previews, versions, and staff decision state.',
            inputSchema: { type: 'object', properties: { batchId: { type: 'string', description: 'The recovery batch ID returned by stage_recovery_plan.' } }, required: ['batchId'], additionalProperties: false },
            annotations: { readOnlyHint: true, untrustedContentHint: true },
            execute: async (rawInput) => {
              const input = rawInput as { batchId: string };
              const result = await apiRequest<{ batch: RecoveryBatch; workspace: WorkspaceSnapshot }>(`/api/recovery?batchId=${encodeURIComponent(input.batchId)}`);
              acceptWorkspace(result.workspace);
              return { batch: result.batch, readOnly: true };
            },
          },
          { signal: controller.signal },
        ),
        document.modelContext!.registerTool(
          {
            name: 'apply_approved_recovery_batch',
            title: 'Apply approved recovery batch',
            description: 'Apply an unchanged recovery batch after attributable staff approval on the ordinary page. Records simulated outreach or staff escalation only; no external communication occurs.',
            inputSchema: {
              type: 'object',
              properties: {
                batchId: { type: 'string', description: 'The approved recovery batch ID.' },
                expectedBatchVersion: { type: 'integer', minimum: 1, description: 'The approved batch version.' },
              },
              required: ['batchId', 'expectedBatchVersion'],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: false, untrustedContentHint: true },
            execute: async (rawInput) => {
              const input = rawInput as { batchId: string; expectedBatchVersion: number };
              const result = await runToolCall(() => apiRequest<{ batch: RecoveryBatch; appliedActions: number; workspace: WorkspaceSnapshot }>('/api/recovery', {
                method: 'POST',
                body: JSON.stringify({ operation: 'apply', batchId: input.batchId, expectedBatchVersion: input.expectedBatchVersion, idempotencyKey: `apply_${input.batchId}_${input.expectedBatchVersion}` }),
              }));
              acceptWorkspace(result.workspace);
              return { batch: result.batch, appliedActions: result.appliedActions, simulatedOnly: true, queueRevision: result.workspace.queueRevision };
            },
          },
          { signal: controller.signal },
        ),
      ]);
      setToolStatus('ready');
    };

    register().catch(() => setToolStatus('error'));
    return () => controller.abort();
  }, [acceptWorkspace]);

  const runPageAction = useCallback(async (key: string, path: string, body: Record<string, unknown>, successMessage: string) => {
    setBusyAction(key);
    setNotice(null);
    try {
      const result = await apiRequest<{ workspace: WorkspaceSnapshot }>(path, {
        method: 'POST',
        headers: { 'x-intake-rescue-ui-action': 'page-control' },
        body: JSON.stringify(body),
      });
      acceptWorkspace(result.workspace);
      setNotice({ kind: 'success', message: successMessage });
    } catch (error) {
      const message = error instanceof ApiError ? `${error.code}: ${error.message}` : 'The page action failed.';
      setNotice({ kind: 'error', message });
    } finally {
      setBusyAction(null);
    }
  }, [acceptWorkspace]);

  const latestBatch = workspace?.batches[0] ?? null;
  const latestAppliedBatch = workspace?.batches.find((batch) => batch.status === 'applied') ?? null;
  const completedEventId = workspace?.auditEvents.find((event) => event.eventType === 'synthetic_inbound_completed')?.entityId ?? null;
  const completedInboundId = workspace?.requests.find(
    (request) => request.id === completedEventId && request.status === 'ready_for_staff_review',
  )?.id ?? null;
  const inboundCandidate = useMemo(() => {
    if (!workspace || !latestAppliedBatch || completedInboundId) return null;
    const requestIds = latestAppliedBatch.actions.filter((action) => action.status === 'applied' && action.actionType !== 'manual_staff_review').map((action) => action.requestId);
    return workspace.requests.find((request) => requestIds.includes(request.id) && request.status === 'stalled') ?? null;
  }, [completedInboundId, latestAppliedBatch, workspace]);

  const decideBatch = (decision: 'approve' | 'reject') => {
    if (!latestBatch) return;
    void runPageAction(
      `${decision}-${latestBatch.id}`,
      '/api/recovery',
      { operation: decision, batchId: latestBatch.id, expectedBatchVersion: latestBatch.version, ...(decision === 'reject' ? { reason: rejectionReason } : {}) },
      decision === 'approve' ? `Approved ${latestBatch.id}. The agent may now apply version ${latestBatch.version + 1}.` : `Rejected ${latestBatch.id}. No action can be applied.`,
    );
  };

  const completeInbound = (requestId: string) => runPageAction(
    `inbound-${requestId}`,
    '/api/demo',
    { operation: 'completeInbound', requestId, eventKey: `inbound_${requestId}_completion` },
    `${requestId} is ready for staff review.`,
  );

  if (loading) {
    return <main className="state-screen" aria-busy="true" aria-live="polite" role="status"><div className="loading-mark" aria-hidden="true">IR</div><h1>Opening the recovery workspace</h1><p>Loading the isolated synthetic queue and its audit history.</p></main>;
  }

  if (loadError || !workspace) {
    return <main className="state-screen" role="alert"><div className="loading-mark loading-mark--error" aria-hidden="true">!</div><h1>The recovery workspace could not open</h1><p>{loadError ?? 'A signed-in workspace is required.'}</p><button type="button" className="button button--primary" onClick={() => location.reload()}>Try again</button></main>;
  }

  const can = (capability: ClinicCapability) => workspace.viewer.capabilities.includes(capability);

  return (
    <>
    <a className="skip-link" href="#main-content">Skip to recovery workspace</a>
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#queue" aria-label="Intake Rescue home"><span className="brand-mark" aria-hidden="true">IR</span><span><strong>Intake Rescue</strong><small>Synthetic recovery workspace</small></span></a>
        <div className="topbar-actions"><span className="viewer-label">{workspace.clinic.name} · {statusLabel(workspace.viewer.role)} · {workspace.viewer.displayName}</span><div className={`tool-pill tool-pill--${toolStatus}`} role="status" aria-live="polite" aria-atomic="true"><span aria-hidden="true" />{toolStatus === 'ready' && '4 WebMCP tools ready'}{toolStatus === 'checking' && 'Registering site tools'}{toolStatus === 'unsupported' && 'Ordinary page mode'}{toolStatus === 'error' && 'Tool registration needs attention'}</div></div>
      </header>

      <section className="workspace" id="queue">
        <aside className="sidebar" aria-label="Workspace navigation">
          <div><p className="eyebrow">Workspace</p><nav><a className="nav-link nav-link--active" href="#queue"><span aria-hidden="true">◎</span> Recovery queue<b>{workspace.summary.stalledRequests}</b></a><a className="nav-link" href="#review"><span aria-hidden="true">◇</span> Review batch</a><a className="nav-link" href="#activity"><span aria-hidden="true">↗</span> Activity</a></nav></div>
          <div className="scope-note"><span>Pilot boundary</span><strong>Synthetic records only</strong><p>Clinic role: {statusLabel(workspace.viewer.role)}. Applying a batch records a simulation. It never contacts a person or external system.</p></div>
        </aside>

        <div className="content" id="main-content" tabIndex={-1}>
          {notice && <div className={`notice notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><strong>{notice.kind === 'success' ? 'Recorded' : 'Not completed'}</strong><span>{notice.message}</span><button type="button" aria-label="Dismiss notice" onClick={() => setNotice(null)}>×</button></div>}
          <div className="intro-row"><div><p className="eyebrow">Queue revision {workspace.queueRevision}</p><h1>Recover the queue</h1><p className="lede">Turn stalled synthetic intake requests into an explainable, staff-approved recovery plan—without giving the agent approval authority.</p></div><div className="principle"><span>Operating principle</span><p>The agent organizes. Deterministic rules govern. Staff decides.</p></div></div>
          {toolStatus === 'unsupported' && <div className="browser-note" role="note"><strong>The page is fully usable here.</strong><span>Open it in ChatGPT&apos;s in-app browser to let the agent discover and invoke the four WebMCP tools.</span></div>}

          <section className="summary-grid" aria-label="Queue summary">
            <article><span>Stalled requests</span><strong>{workspace.summary.stalledRequests}</strong><small>Past the 24-hour threshold</small></article>
            <article><span>Ready for staff review</span><strong>{workspace.summary.readyForStaffReview}</strong><small>All intake steps complete</small></article>
            <article><span>Waiting on staff</span><strong>{workspace.summary.waitingOnStaff}</strong><small>Human attention required</small></article>
            <article><span>Oldest stalled</span><strong>{workspace.summary.oldestStalledHours}h</strong><small>Fictional request age</small></article>
          </section>

          <section className="queue-card" aria-labelledby="intake-requests-heading">
            <div className="section-heading"><div><p className="eyebrow">Durable D1 state</p><h2 id="intake-requests-heading">Intake requests</h2></div><span>{workspace.summary.totalRequests} fictional records</span></div>
            {workspace.requests.length === 0 ? <div className="empty-panel"><strong>No requests in this workspace</strong><p>{can('reset') ? 'Use reset to restore the synthetic demonstration.' : 'Ask a clinic owner to restore the synthetic demonstration.'}</p></div> : (
              <div className="table-wrap" role="region" aria-label="Intake requests table" tabIndex={0}><table><caption className="sr-only">Synthetic intake requests, their current state, missing step, outreach history, and next policy-allowed action.</caption><thead><tr><th>Request</th><th>Status</th><th>Waiting</th><th>Missing step</th><th>Last outreach</th><th>Next allowed action</th><th>History</th></tr></thead><tbody>
                {workspace.requests.map((request) => {
                  const history = workspace.auditEvents.filter((event) => event.entityId === request.id);
                  return <tr key={request.id}><td><strong>{request.id}</strong><small>Version {request.version} · fictional</small></td><td><span className={`status-badge status-badge--${request.status}`}>{statusLabel(request.status)}</span></td><td>{request.ageHours === null ? '—' : <span className="age-badge">{request.ageHours}h</span>}</td><td>{request.missingStep ?? 'Complete'}</td><td>{request.lastOutreach}</td><td>{request.nextAllowedAction}</td><td><details className="history-popover"><summary>{history.length} events</summary><div>{history.length === 0 ? <p>No request-specific events yet.</p> : history.map((event) => <p key={event.id}><strong>{eventTitle(event)}</strong><time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time></p>)}</div></details></td></tr>;
                })}
              </tbody></table></div>
            )}
          </section>

          <section className="review-card" id="review">
            <div className="section-heading"><div><p className="eyebrow">Human decision surface</p><h2>Recovery batch review</h2></div>{latestBatch && <span className={`batch-status batch-status--${latestBatch.status}`}>{statusLabel(latestBatch.status)}</span>}</div>
            {!latestBatch ? <div className="empty-panel empty-panel--review"><div className="activity-icon" aria-hidden="true">◇</div><div><strong>No recovery batch staged</strong><p>Ask ChatGPT to get the queue summary, then stage a recovery plan using that queue revision.</p></div></div> : (
              <div className="batch-layout">
                <div className="batch-summary"><p className="eyebrow">{latestBatch.id}</p><h3>{latestBatch.proposedCount} proposed · {latestBatch.blockedCount} blocked</h3><dl><div><dt>Policy</dt><dd>{latestBatch.policyVersion}</dd></div><div><dt>Batch version</dt><dd>{latestBatch.version}</dd></div><div><dt>Queue captured</dt><dd>{latestBatch.queueRevision}</dd></div><div><dt>Created</dt><dd>{formatDateTime(latestBatch.createdAt)}</dd></div></dl>
                  {latestBatch.status === 'draft' && (can('decide') ? <div className="decision-panel"><label htmlFor="rejection-reason">Optional rejection reason</label><input id="rejection-reason" aria-describedby="decision-help" value={rejectionReason} maxLength={400} onChange={(event) => setRejectionReason(event.target.value)} placeholder="What should change?"/><div className="decision-actions"><button type="button" className="button button--primary" disabled={Boolean(busyAction) || latestBatch.proposedCount === 0} onClick={() => decideBatch('approve')}>{busyAction === `approve-${latestBatch.id}` ? 'Approving…' : 'Approve batch'}</button><button type="button" className="button button--secondary" disabled={Boolean(busyAction)} onClick={() => decideBatch('reject')}>{busyAction === `reject-${latestBatch.id}` ? 'Rejecting…' : 'Reject'}</button></div><p id="decision-help">Only this ordinary page can record the staff decision. No approval WebMCP tool exists.</p></div> : <div className="decision-record"><strong>Read-only clinic role</strong><p>An owner or intake staff member must approve or reject this batch.</p></div>)}
                  {latestBatch.status !== 'draft' && <div className={`decision-record decision-record--${latestBatch.status}`}><strong>{statusLabel(latestBatch.status)}</strong><p>{latestBatch.status === 'approved' && `Approved by ${actorLabel(latestBatch.approvedBy!, workspace.viewer.actorId)}. Ask the agent to apply batch version ${latestBatch.version}.`}{latestBatch.status === 'rejected' && `Rejected by ${actorLabel(latestBatch.rejectedBy!, workspace.viewer.actorId)}${latestBatch.rejectionReason ? `: ${latestBatch.rejectionReason}` : '.'}`}{latestBatch.status === 'applied' && `Applied once at ${formatDateTime(latestBatch.appliedAt!)}. All recorded actions were simulated.`}</p></div>}
                </div>
                <ol className="action-list">{latestBatch.actions.map((action) => <li key={action.id} className={action.status === 'blocked' ? 'action-item action-item--blocked' : 'action-item'}><div className="action-state" aria-hidden="true">{action.status === 'blocked' ? '×' : action.status === 'applied' ? '✓' : '→'}</div><div><div className="action-heading"><strong>{action.requestId}</strong><code>{action.ruleId}</code><span>{statusLabel(action.status)}</span></div><p>{action.rationale}</p>{action.preview && <blockquote>{action.preview}</blockquote>}{action.blockedReason && <small>{action.blockedReason}</small>}</div></li>)}</ol>
              </div>
            )}
          </section>

          <section className="demo-card" aria-label="Synthetic demo controls">
            <div><p className="eyebrow">UI-only demonstration controls</p><h2>Complete the recovery story</h2><p>{inboundCandidate ? `A simulated recovery action exists for ${inboundCandidate.id}. Record its fictional intake completion to move it forward.` : completedInboundId ? `${completedInboundId} is ready for staff review. Replay the same event to prove duplicate rejection.` : 'Apply an approved batch first. Then a synthetic inbound completion becomes available here.'}</p></div>
            <div className="demo-actions">{can('complete_inbound') && inboundCandidate && <button type="button" className="button button--primary" disabled={Boolean(busyAction)} onClick={() => void completeInbound(inboundCandidate.id)}>{busyAction === `inbound-${inboundCandidate.id}` ? 'Recording…' : `Complete ${inboundCandidate.id}`}</button>}{can('complete_inbound') && !inboundCandidate && completedInboundId && <button type="button" className="button button--secondary" disabled={Boolean(busyAction)} onClick={() => void completeInbound(completedInboundId)}>Replay inbound event</button>}{can('reset') && <button type="button" className="button button--quiet" disabled={Boolean(busyAction)} onClick={() => void runPageAction('reset', '/api/demo', { operation: 'reset', idempotencyKey: `reset_${workspace.queueRevision}` }, 'The isolated synthetic workspace was restored.')}>{busyAction === 'reset' ? 'Resetting…' : 'Reset demo'}</button>}{!can('complete_inbound') && <span className="viewer-label">Read-only role</span>}</div>
          </section>

          <section className="activity-card" id="activity" aria-labelledby="activity-heading">
            <div className="section-heading"><div><p className="eyebrow">Shared durable state</p><h2 id="activity-heading">Activity timeline</h2></div><span aria-live="polite" aria-atomic="true">{workspace.auditEvents.length} recent events</span></div>
            {workspace.auditEvents.length === 0 ? <div className="empty-panel"><strong>No activity yet</strong><p>Agent and page actions will appear here.</p></div> : <ol className="activity-list">{workspace.auditEvents.map((event) => <li key={event.id}><div className={`activity-icon ${event.eventType.includes('rejected') ? 'activity-icon--blocked' : 'activity-icon--success'}`} aria-hidden="true">{event.eventType.includes('rejected') ? '×' : '✓'}</div><div><strong>{eventTitle(event)}</strong><p>{event.toolName ? <><code>{event.toolName}</code> · </> : null}{actorLabel(event.actorId, workspace.viewer.actorId)}{event.entityId ? ` · ${event.entityId}` : ''}{typeof event.details.code === 'string' ? ` · ${event.details.code}` : ''}</p></div><time dateTime={event.createdAt}>{formatClock(event.createdAt)}</time></li>)}</ol>}
          </section>
        </div>
      </section>
    </main>
    </>
  );
}
