import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type Registration = {
  tool: WebMCP.ModelContextTool;
  options?: WebMCP.ModelContextRegisterToolOptions;
};

declare global {
  interface Window {
    __aamRegistrations: Registration[];
    axe: {
      run(root: Document): Promise<{ violations: Array<{ id: string; impact: string | null; help: string; nodes: unknown[] }> }>;
    };
  }
}

const toolNames = [
  'get_order',
  'get_return_exchange_options',
  'stage_resolution_plan',
  'get_resolution_plan',
  'apply_approved_resolution',
];

const heroIntents = [
  { itemId: 'ITEM-JACKET', preferredOutcome: 'refund' },
  {
    itemId: 'ITEM-SHOES',
    preferredOutcome: 'exchange',
    exchangeVariantId: 'SHOES-SIZE-9',
    fallbackOutcome: 'refund',
    maximumAdditionalCost: '0.00',
  },
  { itemId: 'ITEM-COFFEE', preferredOutcome: 'keep' },
];

async function installModelContextShim(page: Page, actorId: string) {
  await page.addInitScript((identity) => {
    window.sessionStorage.setItem('accessible-action-mode-local-actor', identity);
    const registry = new Map<string, Registration>();
    const events = new EventTarget();
    const sync = () => {
      window.__aamRegistrations = [...registry.values()];
      events.dispatchEvent(new Event('toolchange'));
    };
    const modelContext: WebMCP.ModelContext = {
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
    window.__aamRegistrations = [];
  }, actorId);
}

async function installLocalActor(page: Page, actorId: string) {
  await page.addInitScript((identity) => {
    window.sessionStorage.setItem('accessible-action-mode-local-actor', identity);
  }, actorId);
}

async function invokeTool(page: Page, name: string, input: Record<string, unknown>) {
  return page.evaluate(async ({ toolName, toolInput }) => {
    const registration = window.__aamRegistrations.find(({ tool }) => tool.name === toolName);
    if (!registration) return { ok: false, error: { code: 'TOOL_NOT_FOUND', message: toolName } };
    const controller = new AbortController();
    try {
      const output = await registration.tool.execute(toolInput, { signal: controller.signal });
      return { ok: true, output };
    } catch (error) {
      const failure = error as Error & { code?: string; requiredAction?: string };
      return {
        ok: false,
        error: {
          code: failure.code ?? failure.name,
          message: failure.message,
          requiredAction: failure.requiredAction,
        },
      };
    }
  }, { toolName: name, toolInput: input });
}

test('registers exactly five tools and synchronizes the guarded hero workflow', async ({ page }) => {
  await installModelContextShim(page, `e2e-tools-${Date.now()}`);
  const response = await page.goto('/');
  expect(response?.headers()['permissions-policy']).toContain('tools=(self)');
  await expect(page.getByText('5 agent tools ready')).toBeVisible();

  const registrations = await page.evaluate(async () => ({
    names: window.__aamRegistrations.map(({ tool }) => tool.name),
    executeTypes: window.__aamRegistrations.map(({ tool }) => typeof tool.execute),
    exposedTo: window.__aamRegistrations.map(({ options }) => options?.exposedTo ?? null),
    queriedNames: (await document.modelContext!.getTools()).map((tool) => tool.name),
    annotations: window.__aamRegistrations.map(({ tool }) => [tool.name, tool.annotations?.readOnlyHint]),
  }));
  expect(registrations.names).toEqual(toolNames);
  expect(registrations.queriedNames).toEqual(toolNames);
  expect(registrations.executeTypes).toEqual(['function', 'function', 'function', 'function', 'function']);
  expect(registrations.exposedTo).toEqual([null, null, null, null, null]);
  expect(registrations.annotations).toEqual([
    ['get_order', true],
    ['get_return_exchange_options', true],
    ['stage_resolution_plan', false],
    ['get_resolution_plan', true],
    ['apply_approved_resolution', false],
  ]);

  await page.getByRole('button', { name: 'Reset synthetic demo' }).click();
  await expect(page.getByRole('status')).toContainText('Synthetic demo reset');

  const order = await invokeTool(page, 'get_order', { orderId: 'AAM-2048' });
  expect(order).toMatchObject({ ok: true, output: { orderId: 'AAM-2048', orderVersion: 'order-v1', readOnly: true } });
  await expect(page.getByRole('status')).toContainText('Agent read the current order');

  const options = await invokeTool(page, 'get_return_exchange_options', {
    orderId: 'AAM-2048',
    itemIds: ['ITEM-JACKET', 'ITEM-SHOES', 'ITEM-COFFEE'],
    expectedOrderVersion: 'order-v1',
  });
  expect(options).toMatchObject({ ok: true, output: { orderId: 'AAM-2048', policyVersion: 'aam-returns-policy-v1', readOnly: true } });

  const staged = await invokeTool(page, 'stage_resolution_plan', {
    orderId: 'AAM-2048',
    expectedOrderVersion: 'order-v1',
    intents: heroIntents,
    preferredReturnMethod: 'any_free_method',
  });
  expect(staged).toMatchObject({
    ok: true,
    output: {
      status: 'staged',
      approvalStatus: 'pending',
      totalRefund: '74.00',
      totalAdditionalCost: '0.00',
      submitted: false,
    },
  });
  const planId = (staged as { output: { planId: string } }).output.planId;
  await expect(page.getByText('Not submitted', { exact: true })).toBeVisible();
  await expect(page.getByText('Refund $74.00 to the masked payment method')).toBeVisible();
  await expect(page.getByText('Exchange for Stone · Size 9 at $0.00 additional cost')).toBeVisible();
  await expect(page.getByText('Keep this item with no change')).toBeVisible();
  await expect(page.getByText('Based on order-v1', { exact: true })).toBeVisible();
  await expect(page.getByText('Fees').locator('..')).toContainText('None');
  await expect(page.getByRole('heading', { name: 'Exact before-and-after review' })).toBeVisible();
  await expect(page.getByText('Before: Delivered · no return started').first()).toBeVisible();
  await expect(page.getByText('After: Refund $74.00 pending after drop-off')).toBeVisible();
  await expect(page.getByText(/Deadline Sep 30/).first()).toBeVisible();

  const beforeApproval = await invokeTool(page, 'apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: 'e2e:apply:before-approval',
  });
  expect(beforeApproval).toMatchObject({ ok: false, error: { code: 'APPROVAL_REQUIRED' } });
  await expect(page.getByRole('alert')).toContainText('APPROVAL_REQUIRED');

  await page.getByRole('button', { name: 'Approve exact plan' }).click();
  await expect(page.getByText('Approved · not applied', { exact: true })).toBeVisible();
  await expect(page.getByText(/Approved by Current signed-in shopper/)).toBeVisible();

  const reread = await invokeTool(page, 'get_resolution_plan', { planId });
  expect(reread).toMatchObject({ ok: true, output: { status: 'approved', approvalStatus: 'approved', submitted: false } });

  const applied = await invokeTool(page, 'apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: 'e2e:apply:approved-once',
  });
  expect(applied).toMatchObject({
    ok: true,
    output: {
      status: 'applied',
      refundPending: '$74.00',
      exchangeReserved: 'Stone · Size 9',
      qrCodeReference: 'AAM-QR-2048',
      simulatedOnly: true,
    },
  });
  await expect(page.getByText('Applied once · synthetic', { exact: true })).toBeVisible();
  await expect(page.getByText('refund pending', { exact: true })).toBeVisible();
  await expect(page.getByText('exchange reserved', { exact: true })).toBeVisible();

  const duplicate = await invokeTool(page, 'apply_approved_resolution', {
    planId,
    expectedPlanVersion: 'plan-v1',
    idempotencyKey: 'e2e:apply:second-attempt',
  });
  expect(duplicate).toMatchObject({ ok: false, error: { code: 'DUPLICATE_EXECUTION' } });
  await expect(page.getByRole('alert')).toContainText('DUPLICATE_EXECUTION');
  await expect(page.getByText('ITEM-JACKET · item-v2')).toBeVisible();
  await expect(page.getByText('ITEM-SHOES · item-v2')).toBeVisible();
});

test('ordinary page fallback is keyboard-usable, reflows, and passes axe', async ({ page }) => {
  await installLocalActor(page, `e2e-page-${Date.now()}`);
  await page.setViewportSize({ width: 640, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  await expect(page.getByText('Agent tools are not available in this browser.')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to your return' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();

  await page.getByRole('button', { name: 'Stage review plan' }).click();
  await expect(page.getByText('Not submitted', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reject and revise' }).click();
  await expect(page.getByText('rejected', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply approved plan' })).toBeDisabled();

  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
    tooSmallControls: [...document.querySelectorAll('button, input, select, textarea')]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return !element.hasAttribute('disabled') && (rect.height < 44 || rect.width < 44);
      })
      .map((element) => element.outerHTML.slice(0, 120)),
  }));
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.scrollBehavior).toBe('auto');
  expect(dimensions.tooSmallControls).toEqual([]);

  await page.addScriptTag({ path: path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js') });
  const axe = await page.evaluate(() => window.axe.run(document));
  expect(axe.violations, axe.violations.map((violation) => `${violation.id}: ${violation.help}`).join('\n')).toEqual([]);
});
