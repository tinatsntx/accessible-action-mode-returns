import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { validateLoopbackDemoUrl } from './capture-submission-demo-url.mjs';

const baseUrl = validateLoopbackDemoUrl(process.env.AAM_DEMO_URL ?? 'http://localhost:3100');
const outputRoot = path.resolve(process.env.AAM_CAPTURE_DIR ?? 'output/submission');
const screenshotsDir = path.join(outputRoot, 'screenshots');
const videosDir = path.join(outputRoot, 'video');

await fs.mkdir(screenshotsDir, { recursive: true });
await fs.mkdir(videosDir, { recursive: true });

const browser = await chromium.launch({ headless: process.env.HEADLESS !== 'false' });
const context = await browser.newContext({
  colorScheme: 'light',
  deviceScaleFactor: 1,
  recordVideo: { dir: videosDir, size: { width: 1440, height: 900 } },
  reducedMotion: 'reduce',
  viewport: { width: 1440, height: 900 },
});
const page = await context.newPage();
const actorId = `submission-capture-${Date.now()}`;

await page.addInitScript((identity) => {
  window.sessionStorage.setItem('accessible-action-mode-local-actor', identity);
  const registry = new Map();
  const events = new EventTarget();
  const sync = () => {
    window.__aamSubmissionRegistrations = [...registry.values()];
    events.dispatchEvent(new Event('toolchange'));
  };
  const modelContext = {
    ontoolchange: null,
    async registerTool(tool, options) {
      registry.set(tool.name, { tool, options });
      options?.signal?.addEventListener('abort', () => {
        if (registry.get(tool.name)?.tool === tool) registry.delete(tool.name);
        sync();
      }, { once: true });
      sync();
    },
    async getTools() {
      return [...registry.values()].map(({ tool }) => ({
        name: tool.name,
        title: tool.title ?? tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
        window,
        origin: window.location.origin,
      }));
    },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };
  Object.defineProperty(document, 'modelContext', { configurable: true, value: modelContext });
  window.__aamSubmissionRegistrations = [];
}, actorId);

async function invokeTool(name, input) {
  return page.evaluate(async ({ toolName, toolInput }) => {
    const registration = window.__aamSubmissionRegistrations.find(({ tool }) => tool.name === toolName);
    if (!registration) throw new Error(`Tool not registered: ${toolName}`);
    const controller = new AbortController();
    try {
      return { ok: true, output: await registration.tool.execute(toolInput, { signal: controller.signal }) };
    } catch (error) {
      return {
        ok: false,
        error: {
          code: error?.code ?? error?.name ?? 'ERROR',
          message: error?.message ?? String(error),
          requiredAction: error?.requiredAction,
        },
      };
    }
  }, { toolName: name, toolInput: input });
}

async function pause(milliseconds = 1200) {
  await page.waitForTimeout(milliseconds);
}

async function announceTool(name, purpose) {
  await page.evaluate(({ toolName, toolPurpose }) => {
    document.getElementById('aam-submission-callout')?.remove();
    const callout = document.createElement('div');
    callout.id = 'aam-submission-callout';
    callout.setAttribute('role', 'status');
    callout.style.cssText = [
      'position:fixed',
      'top:92px',
      'right:32px',
      'z-index:2147483647',
      'max-width:520px',
      'padding:16px 20px',
      'border:2px solid #ef6a4b',
      'border-radius:16px',
      'background:#14263d',
      'box-shadow:0 12px 32px rgba(20,38,61,.28)',
      'color:#fff',
      'font:600 16px/1.35 system-ui,sans-serif',
    ].join(';');
    callout.innerHTML = `<div style="color:#ff9279;font-size:12px;letter-spacing:.11em;text-transform:uppercase">WebMCP tool call</div><div style="margin-top:4px;font-size:20px">${toolName}</div><div style="margin-top:4px;color:#dbe6f0;font-weight:400">${toolPurpose}</div>`;
    document.body.append(callout);
  }, { toolName: name, toolPurpose: purpose });
  await pause(1200);
}

async function clearAnnouncement() {
  await page.evaluate(() => document.getElementById('aam-submission-callout')?.remove());
}

async function shot(name, options = {}) {
  await page.screenshot({
    path: path.join(screenshotsDir, `${name}.png`),
    animations: 'disabled',
    fullPage: options.fullPage ?? false,
  });
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Say what should happen.' }).waitFor({ state: 'visible' });
  await page.getByText('5 agent tools ready').waitFor({ state: 'visible' });
  await pause(1800);

  await page.getByRole('button', { name: 'Reset synthetic demo' }).click();
  await page.getByRole('status').filter({ hasText: 'Synthetic demo reset' }).waitFor({ state: 'visible' });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await pause();
  await shot('01-order-workspace');

  await announceTool('get_order', 'Read the current authenticated order.');
  const order = await invokeTool('get_order', { orderId: 'AAM-2048' });
  if (!order.ok) throw new Error(`get_order failed: ${JSON.stringify(order.error)}`);
  await pause();

  await announceTool('get_return_exchange_options', 'Read current eligibility, inventory, money, and methods.');
  const options = await invokeTool('get_return_exchange_options', {
    orderId: 'AAM-2048',
    itemIds: ['ITEM-JACKET', 'ITEM-SHOES', 'ITEM-COFFEE'],
    expectedOrderVersion: 'order-v1',
  });
  if (!options.ok) throw new Error(`get_return_exchange_options failed: ${JSON.stringify(options.error)}`);
  await pause();

  await announceTool('stage_resolution_plan', 'Create a local review proposal without submitting anything.');
  const staged = await invokeTool('stage_resolution_plan', {
    orderId: 'AAM-2048',
    expectedOrderVersion: 'order-v1',
    intents: [
      { itemId: 'ITEM-JACKET', preferredOutcome: 'refund' },
      {
        itemId: 'ITEM-SHOES',
        preferredOutcome: 'exchange',
        exchangeVariantId: 'SHOES-SIZE-9',
        fallbackOutcome: 'refund',
        maximumAdditionalCost: '0.00',
      },
      { itemId: 'ITEM-COFFEE', preferredOutcome: 'keep' },
    ],
    preferredReturnMethod: 'any_free_method',
  });
  if (!staged.ok) throw new Error(`stage_resolution_plan failed: ${JSON.stringify(staged.error)}`);
  const planId = staged.output.planId;
  await page.getByText('Not submitted', { exact: true }).waitFor({ state: 'visible' });
  await clearAnnouncement();
  await page.getByRole('heading', { name: 'Review before anything happens' }).scrollIntoViewIfNeeded();
  await pause(2000);
  await shot('02-staged-not-submitted');

  await announceTool('apply_approved_resolution', 'Attempt before page approval: expected to fail closed.');
  const beforeApproval = await invokeTool('apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: `submission:before:${Date.now()}`,
  });
  if (beforeApproval.ok || beforeApproval.error?.code !== 'APPROVAL_REQUIRED') {
    throw new Error(`Expected APPROVAL_REQUIRED: ${JSON.stringify(beforeApproval)}`);
  }
  await clearAnnouncement();
  await page.getByRole('alert').scrollIntoViewIfNeeded();
  await pause(1800);
  await shot('03-approval-required');

  await page.getByRole('button', { name: 'Approve exact plan' }).click();
  await page.getByText('Approved · not applied', { exact: true }).waitFor({ state: 'visible' });
  await pause(1800);
  await shot('04-page-approved');

  await announceTool('get_resolution_plan', 'Read the same approved plan shown on the page.');
  const reread = await invokeTool('get_resolution_plan', { planId });
  if (!reread.ok) throw new Error(`get_resolution_plan failed: ${JSON.stringify(reread.error)}`);
  await pause();

  await announceTool('apply_approved_resolution', 'Apply the unchanged page-approved plan exactly once.');
  const applied = await invokeTool('apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: `submission:apply:${Date.now()}`,
  });
  if (!applied.ok) throw new Error(`apply_approved_resolution failed: ${JSON.stringify(applied.error)}`);
  await clearAnnouncement();
  await page.getByText('Applied once · synthetic', { exact: true }).waitFor({ state: 'visible' });
  await pause(2000);
  await shot('05-applied-once');

  await announceTool('apply_approved_resolution', 'Repeat apply: expected DUPLICATE_EXECUTION with no second effect.');
  const duplicate = await invokeTool('apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: `submission:duplicate:${Date.now()}`,
  });
  if (duplicate.ok || duplicate.error?.code !== 'DUPLICATE_EXECUTION') {
    throw new Error(`Expected DUPLICATE_EXECUTION: ${JSON.stringify(duplicate)}`);
  }
  await clearAnnouncement();
  await page.getByRole('alert').scrollIntoViewIfNeeded();
  await pause(2200);
  await shot('06-duplicate-blocked');

  await page.getByRole('heading', { name: 'Recent workspace activity' }).scrollIntoViewIfNeeded();
  await pause(1800);
  await shot('07-action-history', { fullPage: true });
} finally {
  const video = page.video();
  await page.close();
  const rawVideoPath = video ? await video.path() : null;
  await context.close();
  await browser.close();
  process.stdout.write(`${JSON.stringify({ baseUrl, rawVideoPath, screenshotsDir })}\n`);
}
