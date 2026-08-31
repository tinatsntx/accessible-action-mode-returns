'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApiFailure,
  AppliedResolution,
  FallbackOutcome,
  PreferredOutcome,
  ResolutionIntent,
  ResolutionPlan,
  ReturnMethodPreference,
  WorkspaceSnapshot,
} from '@/lib/contracts';
import { SYNTHETIC_ORDER_ID, SYNTHETIC_SOURCE } from '@/lib/policy';
import { WEBMCP_TOOL_CONTRACTS } from '@/lib/tool-contracts';

const demoRequest =
  'Return the blue jacket. Exchange the running shoes for size 9 only if there is no additional cost; otherwise refund them. Keep the coffee maker. Use a free drop-off option. Do not submit anything until I approve it.';

type Notice = { kind: 'info' | 'success' | 'error'; title: string; detail: string };

class PageApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly requiredAction: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function localActorId() {
  const key = 'accessible-action-mode-local-actor';
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const created = `local-${crypto.randomUUID()}`;
  window.sessionStorage.setItem(key, created);
  return created;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('x-accessible-action-local-user-id', localActorId());
  if (init.body) headers.set('content-type', 'application/json');
  const response = await fetch(path, { ...init, headers, credentials: 'same-origin', cache: 'no-store' });
  const payload = await response.json() as T | ApiFailure;
  if (!response.ok) {
    const failure = payload as ApiFailure;
    throw new PageApiError(
      failure.error?.code ?? 'INTERNAL_ERROR',
      failure.error?.message ?? 'The request could not be completed.',
      failure.error?.requiredAction ?? 'Refresh the workspace and try again.',
      response.status,
    );
  }
  return payload as T;
}

function money(value: string) {
  return `$${value}`;
}

function dateTime(value: string | null) {
  if (!value) return 'Not yet';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function outcomeLabel(plan: ResolutionPlan['itemResolutions'][number]) {
  if (plan.resolvedOutcome === 'refund') return `Refund ${money(plan.refundAmount)} to the masked payment method`;
  if (plan.resolvedOutcome === 'exchange') return `Exchange for ${plan.exchangeVariantLabel} at ${money(plan.additionalCost)} additional cost`;
  if (plan.resolvedOutcome === 'keep') return 'Keep this item with no change';
  return plan.blockedReason ?? 'Blocked by merchant policy';
}

function itemInitials(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase();
}

function fieldId(prefix: string, itemId: string) {
  return `${prefix}-${itemId.replace(/[^A-Za-z0-9_-]/g, '-')}`;
}

function defaultItemChoices(snapshot: WorkspaceSnapshot) {
  let refundAssigned = false;
  const defaultOutcomes: Record<string, PreferredOutcome> = {};
  const defaultVariants: Record<string, string> = {};
  const defaultFallbacks: Record<string, FallbackOutcome> = {};
  const defaultMaximumCosts: Record<string, string> = {};
  const optionsByItem = new Map(snapshot.options.optionsByItem.map((option) => [option.itemId, option]));

  for (const item of snapshot.order.items) {
    const option = optionsByItem.get(item.itemId);
    const exchangeVariant = option?.exchangeVariants.find((variant) => variant.available) ?? option?.exchangeVariants[0];
    if (option?.eligible && exchangeVariant?.available) {
      defaultOutcomes[item.itemId] = 'exchange';
      defaultVariants[item.itemId] = exchangeVariant.variantId;
      defaultFallbacks[item.itemId] = 'refund';
      defaultMaximumCosts[item.itemId] = '0.00';
    } else if (!refundAssigned && option?.eligible) {
      defaultOutcomes[item.itemId] = 'refund';
      refundAssigned = true;
    } else {
      defaultOutcomes[item.itemId] = 'keep';
    }
  }

  return { defaultOutcomes, defaultVariants, defaultFallbacks, defaultMaximumCosts };
}

export default function Home() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>({
    kind: 'info',
    title: 'Loading your order',
    detail: 'The page is connecting to the configured read-only commerce source.',
  });
  const [toolState, setToolState] = useState<'checking' | 'registered' | 'unavailable' | 'error'>('checking');
  const [requestText, setRequestText] = useState(demoRequest);
  const [outcomes, setOutcomes] = useState<Record<string, PreferredOutcome>>({});
  const [exchangeVariantIds, setExchangeVariantIds] = useState<Record<string, string>>({});
  const [fallbackOutcomes, setFallbackOutcomes] = useState<Record<string, FallbackOutcome>>({});
  const [maximumAdditionalCosts, setMaximumAdditionalCosts] = useState<Record<string, string>>({});
  const [returnMethod, setReturnMethod] = useState<ReturnMethodPreference>('any_free_method');
  const planHeadingRef = useRef<HTMLHeadingElement>(null);
  const initializedChoicesRef = useRef<string | null>(null);

  const latestPlan = workspace?.plans[0] ?? null;
  const order = workspace?.order ?? null;
  const sourceLoaded = Boolean(workspace || order);
  const source = workspace?.source ?? order?.source ?? SYNTHETIC_SOURCE;
  const isShopifyDevelopment = source.mode === 'shopify_development';
  const optionsByItem = useMemo(
    () => new Map(workspace?.options.optionsByItem.map((option) => [option.itemId, option]) ?? []),
    [workspace?.options.optionsByItem],
  );

  useEffect(() => {
    if (!workspace) return;
    const choiceKey = `${source.mode}:${workspace.order.orderId}:${workspace.options.policyVersion}`;
    if (initializedChoicesRef.current === choiceKey) return;
    initializedChoicesRef.current = choiceKey;
    const defaults = defaultItemChoices(workspace);
    setOutcomes(defaults.defaultOutcomes);
    setExchangeVariantIds(defaults.defaultVariants);
    setFallbackOutcomes(defaults.defaultFallbacks);
    setMaximumAdditionalCosts(defaults.defaultMaximumCosts);
    const methods = workspace.options.dropOffOptions;
    const hasFreeMethod = methods.some((method) => method.fee === '0.00');
    setReturnMethod((current) => current === 'any_free_method' && !hasFreeMethod
      ? methods[0]?.type ?? 'mail'
      : current);
  }, [source.mode, workspace]);

  const showError = useCallback((error: unknown) => {
    if (error instanceof PageApiError) {
      setNotice({ kind: 'error', title: error.code, detail: `${error.message} ${error.requiredAction}` });
    } else {
      setNotice({
        kind: 'error',
        title: 'INTERNAL_ERROR',
        detail: 'The commerce workflow could not complete that request. Refresh and try again.',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<WorkspaceSnapshot>('/api/workspace')
      .then((snapshot) => {
        if (active) {
          setWorkspace(snapshot);
          setNotice({
            kind: 'info',
            title: 'Ready to stage a plan',
            detail: snapshot.source.mode === 'shopify_development'
              ? 'Shopify-authoritative reads are ready. Nothing is submitted until the exact plan is approved on this page; apply remains simulated-only.'
              : 'Review the structured choices. Nothing is submitted until the exact plan is approved on this page and then applied.',
          });
        }
      })
      .catch((error) => {
        if (active) showError(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showError]);

  const workspaceActorId = workspace?.viewer.actorId;
  useEffect(() => {
    if (!workspaceActorId) return;
    const modelContext = document.modelContext;
    if (!modelContext) {
      const unavailable = window.setTimeout(() => setToolState('unavailable'), 0);
      return () => window.clearTimeout(unavailable);
    }

    const controller = new AbortController();
    let active = true;
    const revealToolError = (error: unknown) => {
      if (active) showError(error);
      throw error;
    };
    const accept = <T extends { workspace?: WorkspaceSnapshot }>(payload: T) => {
      if (active && payload.workspace) setWorkspace(payload.workspace);
      return payload;
    };

    const executeByName: Record<string, WebMCP.ToolExecuteCallback> = {
      get_order: async (input, { signal }) => {
        try {
          const payload = accept(await apiRequest<{ order: WorkspaceSnapshot['order']; workspace: WorkspaceSnapshot }>(
            `/api/order?orderId=${encodeURIComponent(String(input.orderId ?? ''))}&audit=tool`,
            { signal },
          ));
          if (active) setNotice({ kind: 'success', title: 'Agent read the current order', detail: `The ordinary page now reflects the same versioned ${source.label.toLowerCase()} order.` });
          return payload.order;
        } catch (error) {
          return revealToolError(error);
        }
      },
      get_return_exchange_options: async (input, { signal }) => {
        try {
          const payload = accept(await apiRequest<{ options: WorkspaceSnapshot['options']; workspace: WorkspaceSnapshot }>('/api/options', {
            method: 'POST',
            signal,
            body: JSON.stringify(input),
          }));
          if (active) setNotice({
            kind: 'success',
            title: 'Merchant options checked',
            detail: isShopifyDevelopment
              ? 'Shopify supplied current eligibility, refund calculations, and replacement inventory. Shopify did not supply a return deadline; the displayed drop-off step remains part of the simulated plan.'
              : `Eligibility, exchange inventory, fees, and deadlines are authoritative for this ${source.label.toLowerCase()}.`,
          });
          return payload.options;
        } catch (error) {
          return revealToolError(error);
        }
      },
      stage_resolution_plan: async (input, { signal }) => {
        try {
          const payload = accept(await apiRequest<{ plan: ResolutionPlan; workspace: WorkspaceSnapshot }>('/api/resolution', {
            method: 'POST',
            signal,
            body: JSON.stringify({ operation: 'stage', ...input }),
          }));
          if (active) {
            setNotice({ kind: 'success', title: 'Plan staged — not submitted', detail: 'Review the exact plan below. Approval remains an ordinary-page action.' });
            window.setTimeout(() => planHeadingRef.current?.focus(), 0);
          }
          return payload.plan;
        } catch (error) {
          return revealToolError(error);
        }
      },
      get_resolution_plan: async (input, { signal }) => {
        try {
          const payload = accept(await apiRequest<{ plan: ResolutionPlan; workspace: WorkspaceSnapshot }>(
            `/api/resolution?planId=${encodeURIComponent(String(input.planId ?? ''))}&audit=tool`,
            { signal },
          ));
          if (active) setNotice({ kind: 'success', title: 'Agent read the exact plan', detail: 'The tool and ordinary page are synchronized to the same plan version and approval state.' });
          return payload.plan;
        } catch (error) {
          return revealToolError(error);
        }
      },
      apply_approved_resolution: async (input, { signal }) => {
        try {
          const payload = accept(await apiRequest<{ result: AppliedResolution; workspace: WorkspaceSnapshot }>('/api/resolution', {
            method: 'POST',
            signal,
            body: JSON.stringify({ operation: 'apply', ...input }),
          }));
          if (active) {
            setNotice({ kind: 'success', title: 'Approved plan applied once', detail: `The refund and exchange states below are simulated for the ${source.label.toLowerCase()}. No external merchant system was changed.` });
            window.setTimeout(() => planHeadingRef.current?.focus(), 0);
          }
          return payload.result;
        } catch (error) {
          return revealToolError(error);
        }
      },
    };

    Promise.all(WEBMCP_TOOL_CONTRACTS.map((contract) => modelContext.registerTool({
      name: contract.name,
      title: contract.title,
      description: contract.description,
      inputSchema: contract.inputSchema,
      annotations: contract.annotations,
      execute: executeByName[contract.name],
    }, { signal: controller.signal })))
      .then(() => {
        if (active) setToolState('registered');
      })
      .catch((error) => {
        if (!controller.signal.aborted && active) {
          setToolState('error');
          showError(error);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isShopifyDevelopment, showError, source.label, workspaceActorId]);

  function buildIntents(): ResolutionIntent[] {
    if (!order) return [];
    return order.items.map((item) => {
      const option = optionsByItem.get(item.itemId);
      const requestedOutcome = outcomes[item.itemId] ?? 'keep';
      const preferredOutcome = option?.eligible || requestedOutcome === 'keep' ? requestedOutcome : 'keep';
      if (preferredOutcome === 'exchange') {
        const availableVariants = option?.exchangeVariants.filter((variant) => variant.available) ?? [];
        const selectedVariant = availableVariants.find((variant) => variant.variantId === exchangeVariantIds[item.itemId])
          ?? availableVariants[0];
        if (!selectedVariant) return { itemId: item.itemId, preferredOutcome: 'keep' };
        return {
          itemId: item.itemId,
          preferredOutcome,
          exchangeVariantId: selectedVariant.variantId,
          fallbackOutcome: fallbackOutcomes[item.itemId] ?? 'refund',
          maximumAdditionalCost: maximumAdditionalCosts[item.itemId] ?? '0.00',
        };
      }
      return { itemId: item.itemId, preferredOutcome };
    });
  }

  async function runPageAction(label: string, action: () => Promise<void>) {
    setBusy(label);
    try {
      await action();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  }

  function stageFromPage() {
    if (!order) return;
    void runPageAction('stage', async () => {
      const payload = await apiRequest<{ plan: ResolutionPlan; workspace: WorkspaceSnapshot }>('/api/resolution', {
        method: 'POST',
        body: JSON.stringify({
          operation: 'stage',
          orderId: order.orderId,
          expectedOrderVersion: order.orderVersion,
          intents: buildIntents(),
          preferredReturnMethod: returnMethod,
        }),
      });
      setWorkspace(payload.workspace);
      setNotice({ kind: 'success', title: 'Plan staged — not submitted', detail: 'The exact plan is ready for ordinary-page review and approval.' });
      window.setTimeout(() => planHeadingRef.current?.focus(), 0);
    });
  }

  function decide(decision: 'approve' | 'reject') {
    if (!latestPlan) return;
    void runPageAction(decision, async () => {
      const payload = await apiRequest<{ plan: ResolutionPlan; workspace: WorkspaceSnapshot }>('/api/resolution', {
        method: 'POST',
        headers: { 'x-accessible-action-ui-action': 'page-control' },
        body: JSON.stringify({
          operation: decision,
          planId: latestPlan.planId,
          expectedPlanVersion: latestPlan.planVersion,
          ...(decision === 'reject' ? { reason: 'Shopper chose to revise the staged plan.' } : {}),
        }),
      });
      setWorkspace(payload.workspace);
      setNotice(decision === 'approve'
        ? { kind: 'success', title: 'Exact plan approved on this page', detail: 'It is approved but not yet applied. The apply tool or page control will recheck every guard.' }
        : { kind: 'info', title: 'Plan rejected', detail: 'Nothing was submitted. Stage a new plan whenever you are ready.' });
      window.setTimeout(() => planHeadingRef.current?.focus(), 0);
    });
  }

  function applyFromPage() {
    if (!latestPlan) return;
    void runPageAction('apply', async () => {
      const payload = await apiRequest<{ result: AppliedResolution; workspace: WorkspaceSnapshot }>('/api/resolution', {
        method: 'POST',
        body: JSON.stringify({
          operation: 'apply',
          planId: latestPlan.planId,
          expectedPlanVersion: latestPlan.planVersion,
          idempotencyKey: `page:apply:${crypto.randomUUID()}`,
        }),
      });
      setWorkspace(payload.workspace);
      setNotice({
        kind: 'success',
        title: 'Approved plan applied once',
        detail: `${payload.result.refundPending} refund pending; ${payload.result.exchangeReserved ?? 'no exchange'}; simulated-only execution for the ${source.label.toLowerCase()}.`,
      });
      window.setTimeout(() => planHeadingRef.current?.focus(), 0);
    });
  }

  function runDemoOperation(operation: 'makeStale' | 'reset') {
    if (isShopifyDevelopment) return;
    void runPageAction(operation, async () => {
      const payload = await apiRequest<{ workspace: WorkspaceSnapshot }>('/api/demo', {
        method: 'POST',
        headers: { 'x-accessible-action-ui-action': 'page-control' },
        body: JSON.stringify({ operation, idempotencyKey: `page:${operation}:${crypto.randomUUID()}` }),
      });
      setWorkspace(payload.workspace);
      setNotice(operation === 'reset'
        ? { kind: 'success', title: 'Synthetic demo reset', detail: 'The fictional order is back to its original delivered items.' }
        : { kind: 'info', title: 'Order version changed', detail: 'The staged plan is now visibly stale and cannot be approved or applied.' });
      window.setTimeout(() => planHeadingRef.current?.focus(), 0);
    });
  }

  const canApprove = latestPlan?.status === 'staged' && latestPlan.blockedItems.length === 0;
  const canReject = latestPlan?.status === 'staged';
  const canApply = latestPlan?.status === 'approved' || latestPlan?.status === 'applied';
  const isStaleable = latestPlan?.status === 'staged' || latestPlan?.status === 'approved';

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to your return</a>
      <header className="site-header">
        <a className="brand" href="#main-content" aria-label="Morrow and Pine order returns">
          <span className="brand-mark" aria-hidden="true">M·P</span>
          <span><strong>Morrow &amp; Pine</strong><small>Accessible Action Mode</small></span>
        </a>
        <div className="header-meta">
          <span className="signed-in">{workspace ? `Signed in · ${workspace.viewer.displayName}` : 'Connecting securely'}</span>
          <span className={`source-badge source-badge--${sourceLoaded ? source.mode : 'loading'}`} aria-label={`Commerce source: ${sourceLoaded ? source.label : 'loading'}`}>
            <span className="source-badge__dot" aria-hidden="true" />
            <strong>{sourceLoaded ? source.label : 'Source loading'}</strong>
          </span>
          <span className={`tool-status tool-status--${toolState}`} aria-live="polite" aria-atomic="true">
            <span aria-hidden="true" />
            {toolState === 'registered' ? '5 agent tools ready' : toolState === 'unavailable' ? 'Ordinary page mode' : toolState === 'error' ? 'Tool registration issue' : 'Checking agent tools'}
          </span>
        </div>
      </header>

      <main id="main-content" className="page-shell" tabIndex={-1}>
        <section className="intro" aria-labelledby="page-title">
          <div>
            <div className="intro-kicker">
              <p className="eyebrow">Order {order?.orderId ?? SYNTHETIC_ORDER_ID} · {order?.status === 'resolution_applied' ? 'Resolution applied' : 'Delivered'}</p>
              <span className="source-context">{sourceLoaded ? source.label : 'Source loading'}</span>
            </div>
            <h1 id="page-title">Say what should happen.</h1>
            <p className="lede">Describe the outcome once. The store checks what is allowed, shows one exact plan, and waits for your approval.</p>
          </div>
          <p className="principle"><span>{isShopifyDevelopment ? 'Connected development source' : 'How control works'}</span>{isShopifyDevelopment ? 'Shopify-authoritative read + simulated execution.' : 'The agent understands. The store decides what is allowed. You approve.'}</p>
        </section>

        {toolState === 'unavailable' && (
          <section className="mode-banner" aria-label="WebMCP compatibility">
            <strong>Agent tools are not available in this browser.</strong>
            <span>The complete structured workflow still works with the controls below, and the source remains {source.label}.</span>
          </section>
        )}

        {isShopifyDevelopment && (
          <section className="mode-banner mode-banner--shopify" aria-label="Shopify development source">
            <strong>Shopify-authoritative read + simulated execution</strong>
            <span>Order, returnability, replacement inventory, and refund quotes come from Shopify. Deadline and drop-off details are simulated demo policy. Approval stays on this page; apply never mutates Shopify.</span>
          </section>
        )}

        <section className="request-card" aria-labelledby="request-heading">
          <div className="step-number" aria-hidden="true">1</div>
          <div className="request-copy">
            <p className="eyebrow">Start with your words</p>
            <h2 id="request-heading">What would you like to do?</h2>
            <label className="sr-only" htmlFor="shopper-request">Return and exchange request</label>
            <textarea
              id="shopper-request"
              value={requestText}
              onChange={(event) => setRequestText(event.target.value)}
              rows={4}
              disabled={loading}
            />
            <p className="field-help">This request is for a browser agent using the registered tools. Ordinary page staging uses the exact structured choices below. {isShopifyDevelopment ? 'Shopify supplies the order, returnability, replacement inventory, and refund quote; deadline and drop-off details are simulated demo policy.' : `${source.label} supplies the current order and policy.`}</p>
          </div>
          <button className="button button--primary" type="button" onClick={stageFromPage} disabled={!order || Boolean(busy)}>
            {busy === 'stage' ? 'Staging…' : 'Stage review plan'}
          </button>
        </section>

        <section className="choice-panel" aria-labelledby="choices-heading">
          <div className="panel-heading">
            <div><p className="eyebrow">Exact structured choices</p><h2 id="choices-heading">Review each item before staging</h2></div>
            <span className="quiet-badge">Policy {workspace?.options.policyVersion ?? 'loading'}</span>
          </div>
          <div className="choice-grid">
            {(order?.items ?? []).map((item) => {
              const option = optionsByItem.get(item.itemId);
              const selectedOutcome = option?.eligible ? outcomes[item.itemId] ?? 'keep' : 'keep';
              const canExchange = Boolean(option?.eligible && option.exchangeVariants.some((variant) => variant.available));
              return (
                <fieldset className="item-choice" key={item.itemId} disabled={Boolean(busy)}>
                  <legend>{item.title}</legend>
                  <span>{item.variantTitle} · {money(item.unitPrice)}</span>
                  <label htmlFor={fieldId('outcome', item.itemId)}>Requested outcome</label>
                  <select
                    id={fieldId('outcome', item.itemId)}
                    value={selectedOutcome}
                    onChange={(event) => setOutcomes((current) => ({ ...current, [item.itemId]: event.target.value as PreferredOutcome }))}
                  >
                    <option value="refund">Refund</option>
                    {canExchange && <option value="exchange">Exchange</option>}
                    <option value="keep">Keep</option>
                  </select>
                  <small>{option?.eligible
                    ? isShopifyDevelopment
                      ? 'Shopify currently marks this item returnable; no deadline was returned.'
                      : `Returnable until ${dateTime(option.deadline)}`
                    : option?.blockedReason ?? 'Checking eligibility'}</small>
                  {selectedOutcome === 'exchange' && (
                    <div className="exchange-fields">
                      <label htmlFor={fieldId('exchange-variant', item.itemId)}>Exchange variant</label>
                      <select
                        id={fieldId('exchange-variant', item.itemId)}
                        value={exchangeVariantIds[item.itemId] ?? option?.exchangeVariants[0]?.variantId ?? ''}
                        onChange={(event) => setExchangeVariantIds((current) => ({ ...current, [item.itemId]: event.target.value }))}
                        disabled={!option?.exchangeVariants.length}
                      >
                        {option?.exchangeVariants.length ? option.exchangeVariants.map((variant) => (
                          <option key={variant.variantId} value={variant.variantId} disabled={!variant.available}>
                            {variant.label} · {money(variant.additionalCost)} additional cost{variant.available ? '' : ' · unavailable'}
                          </option>
                        )) : <option value="">No exchange variants available</option>}
                      </select>
                      <label htmlFor={fieldId('exchange-cap', item.itemId)}>Maximum additional cost</label>
                      <input
                        id={fieldId('exchange-cap', item.itemId)}
                        inputMode="decimal"
                        pattern="^(0|[1-9]\\d{0,5})\\.\\d{2}$"
                        value={maximumAdditionalCosts[item.itemId] ?? '0.00'}
                        onChange={(event) => setMaximumAdditionalCosts((current) => ({ ...current, [item.itemId]: event.target.value }))}
                      />
                      <label htmlFor={fieldId('exchange-fallback', item.itemId)}>If unavailable or above the limit</label>
                      <select
                        id={fieldId('exchange-fallback', item.itemId)}
                        value={fallbackOutcomes[item.itemId] ?? 'refund'}
                        onChange={(event) => setFallbackOutcomes((current) => ({ ...current, [item.itemId]: event.target.value as FallbackOutcome }))}
                      >
                        <option value="refund">Refund instead</option>
                        <option value="keep">Keep instead</option>
                        <option value="none">Block the plan</option>
                      </select>
                    </div>
                  )}
                </fieldset>
              );
            })}
            {!order && <p className="loading-copy">Loading the configured commerce-source order…</p>}
          </div>
          <div className="method-row">
            <label htmlFor="return-method">Preferred return method</label>
            <select id="return-method" value={returnMethod} onChange={(event) => setReturnMethod(event.target.value as ReturnMethodPreference)} disabled={Boolean(busy) || !workspace?.options.dropOffOptions.length}>
              {workspace?.options.dropOffOptions.some((method) => method.fee === '0.00') && <option value="any_free_method">Any free method</option>}
              {(workspace?.options.dropOffOptions ?? []).map((method) => (
                <option key={method.methodId} value={method.type}>
                  {method.label} · {money(method.fee)} fee
                </option>
              ))}
              {workspace && !workspace.options.dropOffOptions.length && <option value="mail">No return methods available</option>}
            </select>
          </div>
        </section>

        <div className="work-grid">
          <section className="panel" aria-labelledby="order-heading">
            <div className="panel-heading">
              <div><p className="eyebrow">Your order</p><h2 id="order-heading">{order ? `${order.items.length} delivered items` : 'Loading order'}</h2></div>
              <span className="quiet-badge">{order?.maskedRefundDestination ?? 'Masked payment only'}</span>
            </div>
            <ul className="item-list">
              {(order?.items ?? []).map((item, index) => (
                <li key={item.itemId}>
                  <span className={`product-mark product-mark--${(index % 3) + 1}`} aria-hidden="true">{itemInitials(item.title)}</span>
                  <div><strong>{item.title}</strong><span>{item.variantTitle} · Qty {item.quantity}</span><small>{item.itemId} · {item.itemVersion}</small></div>
                  <span className="item-price"><strong>{money(item.unitPrice)}</strong><small>{item.returnStatus === 'none' ? 'Returnable' : item.returnStatus.replace('_', ' ')}</small></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel plan-panel" aria-labelledby="plan-heading">
            <div className="panel-heading">
              <div><p className="eyebrow">Your exact plan</p><h2 id="plan-heading" ref={planHeadingRef} tabIndex={-1}>Review before anything happens</h2></div>
              <span className={`status-badge status-badge--${latestPlan?.status ?? 'waiting'}`}>
                {!latestPlan ? 'No plan staged' : latestPlan.status === 'applied' ? `Applied once · ${isShopifyDevelopment ? 'simulated' : 'synthetic'}` : latestPlan.status === 'approved' ? 'Approved · not applied' : latestPlan.status === 'staged' ? 'Not submitted' : latestPlan.status}
              </span>
            </div>
            {latestPlan ? (
              <>
                <div className="plan-meta">
                  <span>{latestPlan.planId}</span>
                  <span>{latestPlan.planVersion}</span>
                  <span>Based on {latestPlan.expectedOrderVersion}</span>
                  <span>Policy {latestPlan.policyVersion}</span>
                  <span>Plan expires {dateTime(latestPlan.expiresAt)}</span>
                </div>
                <ol className="plan-list">
                  {latestPlan.itemResolutions.map((item) => (
                    <li key={item.itemId} className={item.resolvedOutcome === 'blocked' ? 'plan-item--blocked' : undefined}>
                      <span aria-hidden="true">{item.resolvedOutcome === 'refund' ? '↩' : item.resolvedOutcome === 'exchange' ? '↔' : item.resolvedOutcome === 'keep' ? '✓' : '!'}</span>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{outcomeLabel(item)}</p>
                        <small>
                          {item.policyRuleIds.join(' · ')}
                          {!isShopifyDevelopment && optionsByItem.get(item.itemId)?.deadline
                            ? ` · Deadline ${dateTime(optionsByItem.get(item.itemId)?.deadline ?? null)}`
                            : isShopifyDevelopment ? ' · Merchant return deadline unavailable from Shopify' : ''}
                          {item.fee !== '0.00' ? ` · Fee ${money(item.fee)}` : ''}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
                <dl className="totals">
                  <div><dt>Return method</dt><dd>{latestPlan.returnMethod?.label ?? 'None'}</dd></div>
                  <div><dt>Fees</dt><dd>{latestPlan.fees.length ? latestPlan.fees.map((fee) => `${fee.label}: ${money(fee.amount)}`).join(', ') : 'None'}</dd></div>
                  <div><dt>Total refund</dt><dd>{money(latestPlan.totalRefund)}</dd></div>
                  <div><dt>Additional cost</dt><dd>{money(latestPlan.totalAdditionalCost)}</dd></div>
                  <div><dt>Refund destination</dt><dd>{order?.maskedRefundDestination}</dd></div>
                </dl>
                <section className="plan-diff" aria-labelledby={`diff-${latestPlan.planId}`}>
                  <h3 id={`diff-${latestPlan.planId}`}>Exact before-and-after review</h3>
                  <dl>
                    {latestPlan.exactDiff.map((diff) => (
                      <div key={diff.itemId}>
                        <dt>{latestPlan.itemResolutions.find((item) => item.itemId === diff.itemId)?.title ?? diff.itemId}</dt>
                        <dd><span>Before: {diff.before}</span><span>After: {diff.after}</span></dd>
                      </div>
                    ))}
                  </dl>
                </section>
                {latestPlan.blockedItems.length > 0 && (
                  <div className="blocked-note"><strong>Approval unavailable</strong><span>{latestPlan.blockedItems.map((item) => item.reason).join(' ')}</span></div>
                )}
                <div className="approval-note">
                  <strong>Approval stays on this page.</strong>
                  <span>{latestPlan.approvalStatus === 'approved' ? `Approved by ${latestPlan.approvedByMasked} at ${dateTime(latestPlan.approvedAt)}.` : 'The agent can prepare and explain this plan. Only you can approve it.'}</span>
                </div>
                <div className="button-row">
                  <button className="button button--primary" type="button" onClick={() => decide('approve')} disabled={!canApprove || Boolean(busy)}>{busy === 'approve' ? 'Approving…' : 'Approve exact plan'}</button>
                  <button className="button button--secondary" type="button" onClick={() => decide('reject')} disabled={!canReject || Boolean(busy)}>{busy === 'reject' ? 'Rejecting…' : 'Reject and revise'}</button>
                  <button className="button button--ink" type="button" onClick={applyFromPage} disabled={!canApply || Boolean(busy)}>{busy === 'apply' ? 'Applying…' : latestPlan.status === 'applied' ? 'Try duplicate apply' : isShopifyDevelopment ? 'Apply approved plan (simulated)' : 'Apply approved plan'}</button>
                </div>
              </>
            ) : (
              <div className="empty-plan">
                <span aria-hidden="true">◎</span>
                <strong>No return or exchange has been staged.</strong>
                <p>Review the structured choices, then stage one exact plan. This panel will show the complete before-and-after diff.</p>
              </div>
            )}
          </section>
        </div>

        <section className={`notice notice--${notice.kind}`} aria-live={notice.kind === 'error' ? 'assertive' : 'polite'} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <strong>{notice.title}</strong><span>{notice.detail}</span>
        </section>

        <div className="lower-grid">
          <section className="panel activity-panel" aria-labelledby="activity-heading">
            <div className="panel-heading">
              <div><p className="eyebrow">Auditable by design</p><h2 id="activity-heading">Recent workspace activity</h2></div>
              <span className="quiet-badge">Newest first</span>
            </div>
            {workspace?.auditEvents.length ? (
              <ol className="activity-list">
                {workspace.auditEvents.slice(0, 8).map((event) => (
                  <li key={event.eventId}>
                    <span className={`event-dot event-dot--${event.outcome}`} aria-hidden="true" />
                    <div><strong>{event.eventType.replaceAll('_', ' ')}</strong><span>{event.toolName ? `${event.toolName} · ` : ''}{event.actorLabel}</span></div>
                    <time dateTime={event.createdAt}>{dateTime(event.createdAt)}</time>
                  </li>
                ))}
              </ol>
            ) : <p className="loading-copy">Activity appears here as the workflow runs.</p>}
          </section>

          {!sourceLoaded ? (
            <aside className="demo-panel demo-panel--source" aria-labelledby="demo-heading">
              <p className="eyebrow">Commerce source</p>
              <h2 id="demo-heading">Loading safety controls</h2>
              <p>Source-specific controls remain unavailable until the configured commerce source is verified.</p>
            </aside>
          ) : isShopifyDevelopment ? (
            <aside className="demo-panel demo-panel--source" aria-labelledby="demo-heading">
              <p className="eyebrow">Development source boundary</p>
              <h2 id="demo-heading">Synthetic controls hidden</h2>
              <p>Stale-plan and reset controls are unavailable while Shopify development data is selected. Use the connected source for read verification; approval and apply remain local workflow actions.</p>
              <span className="source-panel-note">{source.label} · simulated-only execution</span>
            </aside>
          ) : (
            <aside className="demo-panel" aria-labelledby="demo-heading">
              <p className="eyebrow">Safe test controls</p>
              <h2 id="demo-heading">Prove the guards</h2>
              <p>These ordinary-page controls change only this signed-in shopper’s synthetic workspace.</p>
              <button className="button button--secondary" type="button" onClick={() => runDemoOperation('makeStale')} disabled={!isStaleable || Boolean(busy)}>{busy === 'makeStale' ? 'Changing…' : 'Make current plan stale'}</button>
              <button className="button button--secondary" type="button" onClick={() => runDemoOperation('reset')} disabled={Boolean(busy)}>{busy === 'reset' ? 'Resetting…' : 'Reset synthetic demo'}</button>
            </aside>
          )}
        </div>

        <details className="proof-panel">
          <summary>
            <span className="proof-summary__eyebrow">Proof</span>
            <span className="proof-summary__title">Verified WebMCP, tests, accessibility, and safety</span>
            <span className="proof-summary__hint">Expand for evidence</span>
          </summary>
          <div className="proof-content">
            <div className="proof-grid">
              <div className="proof-card">
                <h2>Verification coverage</h2>
                <ul className="proof-list">
                  <li><strong>WebMCP</strong><span>{toolState === 'registered' ? 'Exactly five agent tools are registered in this browser.' : 'The contract and page preserve exactly five tools: get_order, get_return_exchange_options, stage_resolution_plan, get_resolution_plan, and apply_approved_resolution.'}</span></li>
                  <li><strong>Tests</strong><span>Automated policy, validation, repository, migration, authorization, and browser-smoke checks cover the guarded workflow.</span></li>
                  <li><strong>Accessibility</strong><span>Keyboard focus, skip navigation, labeled fields, landmarks, live-region errors, responsive reflow, and reduced-motion behavior are verified parts of the journey.</span></li>
                  <li><strong>Safety</strong><span>Page approval is required. Apply is simulated-only and cannot issue a real refund, reserve inventory, buy a label, or contact a merchant.</span></li>
                </ul>
              </div>
              {isShopifyDevelopment && <div className="proof-card proof-card--shopify">
                <h2>Shopify development evidence</h2>
                <p><strong>Level 1 — catalog and order read.</strong> Verified for the fictional AAM-2048 order and its development-store products.</p>
                <p><strong>Level 2 — returns and exchange read.</strong> Verified returnable fulfillments, replacement-variant availability, and the authoritative return calculation: $74 refund and $0 exchange difference.</p>
                <p className="proof-disclaimer">These Levels 1–2 observations were read-only. No return, refund, fulfillment, inventory, label, or customer record was mutated. The app’s apply step remains simulated-only.</p>
              </div>}
            </div>
          </div>
        </details>

        <section className={`safety-strip safety-strip--${source.mode}`} aria-label={`${source.label} safety boundary`}>
          <span aria-hidden="true">◎</span>
          <div>
            <strong>{isShopifyDevelopment ? 'Shopify development read · simulated execution' : 'Safe synthetic demonstration'}</strong>
            <p>{isShopifyDevelopment
              ? 'This page reads a fictional development-store order, current returnability, refund quote, and replacement inventory. Approval is ordinary-page only, and apply cannot mutate Shopify or issue a real refund, reserve inventory, buy a shipping label, or contact a merchant.'
              : 'This experience uses a fictional store, shopper, and order. It cannot issue a real refund, reserve real inventory, buy a shipping label, or contact a merchant.'}</p>
          </div>
        </section>
      </main>
    </>
  );
}
