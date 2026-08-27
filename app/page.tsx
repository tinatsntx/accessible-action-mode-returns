'use client';

import { useEffect, useMemo, useState } from 'react';

type QueueRequest = {
  id: string;
  ageHours: number;
  missingStep: string;
  lastOutreach: string;
  nextAllowedAction: string;
};

type ToolActivity = {
  id: string;
  calledAt: string;
  result: string;
};

const queueRequests: QueueRequest[] = [
  {
    id: 'IR-1042',
    ageHours: 72,
    missingStep: 'Registration form',
    lastOutreach: 'Reminder sent 26h ago',
    nextAllowedAction: 'Wait 22h before another reminder',
  },
  {
    id: 'IR-1047',
    ageHours: 61,
    missingStep: 'Insurance images',
    lastOutreach: 'No outreach recorded',
    nextAllowedAction: 'Stage insurance-document reminder',
  },
  {
    id: 'IR-1051',
    ageHours: 49,
    missingStep: 'Consent signature',
    lastOutreach: 'Reminder sent 25h ago',
    nextAllowedAction: 'Escalate for staff review',
  },
  {
    id: 'IR-1058',
    ageHours: 43,
    missingStep: 'Scheduling preferences',
    lastOutreach: 'No outreach recorded',
    nextAllowedAction: 'Stage scheduling reminder',
  },
];

const queueSummary = {
  totalRequests: 6,
  stalledRequests: 4,
  readyForStaffReview: 1,
  waitingOnStaff: 1,
  oldestStalledHours: 72,
  thresholdHours: 24,
  dataClassification: 'synthetic_demo_data',
} as const;

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export default function Home() {
  const [activity, setActivity] = useState<ToolActivity[]>([]);
  const [toolStatus, setToolStatus] = useState<'checking' | 'ready' | 'unsupported' | 'error'>('checking');

  const queueResult = useMemo(
    () => ({
      queueSummary,
      stalledRequests: queueRequests,
      generatedFrom: 'fictional Intake Rescue demonstration queue',
      readOnly: true,
    }),
    [],
  );

  useEffect(() => {
    if (!document.modelContext) {
      setToolStatus('unsupported');
      return;
    }

    const controller = new AbortController();

    document.modelContext
      .registerTool(
        {
          name: 'get_queue_summary',
          title: 'Get queue summary',
          description:
            'Read the current synthetic Intake Rescue queue summary, including stalled counts and the exact administrative step missing from each stalled request. This tool is read-only and never contacts a patient or changes queue state.',
          inputSchema: {
            type: 'object',
            properties: {},
            additionalProperties: false,
          },
          annotations: {
            readOnlyHint: true,
            untrustedContentHint: false,
          },
          execute: () => {
            const calledAt = new Date();
            const callId = crypto.randomUUID();

            setActivity((current) => [
              {
                id: callId,
                calledAt: formatTime(calledAt),
                result: `Returned ${queueSummary.stalledRequests} stalled requests from synthetic data`,
              },
              ...current,
            ]);

            return {
              ...queueResult,
              toolCall: {
                id: callId,
                name: 'get_queue_summary',
                calledAt: calledAt.toISOString(),
              },
            };
          },
        },
        { signal: controller.signal },
      )
      .then(() => setToolStatus('ready'))
      .catch(() => setToolStatus('error'));

    return () => controller.abort();
  }, [queueResult]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#queue" aria-label="Intake Rescue home">
          <span className="brand-mark" aria-hidden="true">IR</span>
          <span>
            <strong>Intake Rescue</strong>
            <small>Recovery workspace</small>
          </span>
        </a>
        <div className={`tool-pill tool-pill--${toolStatus}`}>
          <span aria-hidden="true" />
          {toolStatus === 'ready' && 'WebMCP tool ready'}
          {toolStatus === 'checking' && 'Checking site tools'}
          {toolStatus === 'unsupported' && 'Open in a WebMCP browser'}
          {toolStatus === 'error' && 'Tool registration needs attention'}
        </div>
      </header>

      <section className="workspace" id="queue">
        <aside className="sidebar" aria-label="Workspace navigation">
          <div>
            <p className="eyebrow">Workspace</p>
            <nav>
              <a className="nav-link nav-link--active" href="#queue">
                <span aria-hidden="true">◎</span> Recovery queue
                <b>4</b>
              </a>
              <a className="nav-link" href="#activity">
                <span aria-hidden="true">↗</span> Agent activity
              </a>
            </nav>
          </div>
          <div className="scope-note">
            <span>Demo boundary</span>
            <strong>Synthetic records only</strong>
            <p>No messages, scheduling, or patient data.</p>
          </div>
        </aside>

        <div className="content">
          <div className="intro-row">
            <div>
              <p className="eyebrow">Wednesday, August 26</p>
              <h1>Recovery queue</h1>
              <p className="lede">Requests that need an administrative next step, kept visible until staff resolves them.</p>
            </div>
            <div className="principle">
              <span>Operating principle</span>
              <p>The agent organizes. Deterministic rules govern. Staff decides.</p>
            </div>
          </div>

          <section className="summary-grid" aria-label="Queue summary">
            <article>
              <span>Stalled requests</span>
              <strong>{queueSummary.stalledRequests}</strong>
              <small>Past the 24-hour threshold</small>
            </article>
            <article>
              <span>Ready for staff review</span>
              <strong>{queueSummary.readyForStaffReview}</strong>
              <small>All intake steps complete</small>
            </article>
            <article>
              <span>Oldest stalled</span>
              <strong>{queueSummary.oldestStalledHours}h</strong>
              <small>Registration form missing</small>
            </article>
          </section>

          <section className="queue-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Needs attention</p>
                <h2>Stalled requests</h2>
              </div>
              <span>Read-only demo</span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Waiting</th>
                    <th>Missing step</th>
                    <th>Last outreach</th>
                    <th>Next allowed action</th>
                  </tr>
                </thead>
                <tbody>
                  {queueRequests.map((request) => (
                    <tr key={request.id}>
                      <td><strong>{request.id}</strong><small>Fictional record</small></td>
                      <td><span className="age-badge">{request.ageHours}h</span></td>
                      <td>{request.missingStep}</td>
                      <td>{request.lastOutreach}</td>
                      <td>{request.nextAllowedAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="activity-card" id="activity" aria-live="polite">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Shared page state</p>
                <h2>Agent activity</h2>
              </div>
              <span>{activity.length} tool {activity.length === 1 ? 'call' : 'calls'}</span>
            </div>

            {activity.length === 0 ? (
              <div className="empty-activity">
                <div className="activity-icon" aria-hidden="true">⌁</div>
                <div>
                  <strong>No tool calls yet</strong>
                  <p>Ask ChatGPT to get the queue summary. The call will appear here on the ordinary page.</p>
                </div>
              </div>
            ) : (
              <ol className="activity-list">
                {activity.map((entry) => (
                  <li key={entry.id}>
                    <div className="activity-icon activity-icon--success" aria-hidden="true">✓</div>
                    <div>
                      <strong><code>get_queue_summary</code> completed</strong>
                      <p>{entry.result}</p>
                    </div>
                    <time>{entry.calledAt}</time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
