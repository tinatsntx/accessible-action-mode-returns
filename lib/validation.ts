import type { FallbackOutcome, PreferredOutcome, ResolutionIntent, ReturnMethodPreference } from './contracts';
import { WorkflowError } from './errors';

function invalid(message: string, details?: Record<string, unknown>): never {
  throw new WorkflowError(400, 'INVALID_INPUT', message, {
    requiredAction: 'Correct the structured input and try again.',
    details,
  });
}

export function asObject(value: unknown, field = 'request body') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid(`${field} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

export function rejectUnknownKeys(value: Record<string, unknown>, allowed: readonly string[], field = 'request body') {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) invalid(`${field} contains unsupported fields.`, { unsupportedFields: unknown });
}

export function requiredString(value: unknown, field: string, maxLength = 200) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength || /[\u0000-\u001f\u007f]/.test(value)) {
    invalid(`${field} must be a non-empty string of at most ${maxLength} safe characters.`);
  }
  return value.trim();
}

export function optionalString(value: unknown, field: string, maxLength = 400) {
  if (value === undefined || value === null || value === '') return undefined;
  return requiredString(value, field, maxLength);
}

export function orderVersion(value: unknown, field = 'expectedOrderVersion') {
  const version = requiredString(value, field, 40);
  const match = /^order-v([1-9]\d*)$/.exec(version);
  if (!match) invalid(`${field} must use the order-vN format.`);
  const parsed = Number(match[1]);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) invalid(`${field} must use a safe positive order-vN version.`);
  return parsed;
}

export function planVersion(value: unknown, field = 'expectedPlanVersion') {
  const version = requiredString(value, field, 40);
  const match = /^plan-v([1-9]\d*)$/.exec(version);
  if (!match) invalid(`${field} must use the plan-vN format.`);
  const parsed = Number(match[1]);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) invalid(`${field} must use a safe positive plan-vN version.`);
  return parsed;
}

export function idempotencyKey(value: unknown) {
  const key = requiredString(value, 'idempotencyKey', 128);
  if (key.length < 8 || !/^[A-Za-z0-9:_-]+$/.test(key)) {
    invalid('idempotencyKey must contain 8 to 128 letters, numbers, colons, underscores, or hyphens.');
  }
  return key;
}

export function itemIds(value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    invalid('itemIds must contain between 1 and 20 item IDs.');
  }
  const ids = value.map((item) => requiredString(item, 'itemIds[]', 80));
  if (new Set(ids).size !== ids.length) invalid('itemIds cannot contain duplicates.');
  return ids;
}

function preferredOutcome(value: unknown): PreferredOutcome {
  if (value !== 'refund' && value !== 'exchange' && value !== 'keep') {
    invalid('preferredOutcome must be refund, exchange, or keep.');
  }
  return value;
}

function fallbackOutcome(value: unknown): FallbackOutcome | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value !== 'refund' && value !== 'keep' && value !== 'none') {
    invalid('fallbackOutcome must be refund, keep, or none.');
  }
  return value;
}

function decimalMoney(value: unknown, field: string) {
  const amount = requiredString(value, field, 12);
  if (!/^(0|[1-9]\d{0,5})\.\d{2}$/.test(amount)) {
    invalid(`${field} must be a non-negative decimal string with exactly two places.`);
  }
  return amount;
}

export function resolutionIntents(value: unknown): ResolutionIntent[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    invalid('intents must contain between 1 and 20 item intents.');
  }
  const intents = value.map((raw, index) => {
    const input = asObject(raw, `intents[${index}]`);
    rejectUnknownKeys(
      input,
      ['itemId', 'preferredOutcome', 'exchangeVariantId', 'fallbackOutcome', 'maximumAdditionalCost'],
      `intents[${index}]`,
    );
    const outcome = preferredOutcome(input.preferredOutcome);
    const variantId = optionalString(input.exchangeVariantId, `intents[${index}].exchangeVariantId`, 80);
    const fallback = fallbackOutcome(input.fallbackOutcome);
    const maximumAdditionalCost = input.maximumAdditionalCost === undefined
      ? undefined
      : decimalMoney(input.maximumAdditionalCost, `intents[${index}].maximumAdditionalCost`);
    if (outcome === 'exchange' && !variantId) invalid(`intents[${index}].exchangeVariantId is required for an exchange.`);
    if (outcome !== 'exchange' && (variantId || fallback || maximumAdditionalCost !== undefined)) {
      invalid(`intents[${index}] includes exchange-only fields for a ${outcome} outcome.`);
    }
    return {
      itemId: requiredString(input.itemId, `intents[${index}].itemId`, 80),
      preferredOutcome: outcome,
      ...(variantId ? { exchangeVariantId: variantId } : {}),
      ...(fallback ? { fallbackOutcome: fallback } : {}),
      ...(maximumAdditionalCost !== undefined ? { maximumAdditionalCost } : {}),
    };
  });
  if (new Set(intents.map((intent) => intent.itemId)).size !== intents.length) {
    invalid('intents cannot contain duplicate item IDs.');
  }
  return intents;
}

export function returnMethodPreference(value: unknown): ReturnMethodPreference {
  if (value === undefined || value === null || value === '') return 'any_free_method';
  if (value !== 'free_dropoff' && value !== 'mail' && value !== 'any_free_method') {
    invalid('preferredReturnMethod must be free_dropoff, mail, or any_free_method.');
  }
  return value;
}

export async function jsonBody(request: Request) {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new WorkflowError(415, 'INVALID_INPUT', 'The request must use application/json.', {
      requiredAction: 'Send a JSON request body with the application/json content type.',
    });
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 16_384) {
    throw new WorkflowError(413, 'INVALID_INPUT', 'The JSON request body must be 16 KiB or smaller.', {
      requiredAction: 'Send only the required structured fields.',
    });
  }
  try {
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let byteLength = 0;
    let text = '';
    if (reader) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          byteLength += value.byteLength;
          if (byteLength > 16_384) {
            await reader.cancel();
            throw new WorkflowError(413, 'INVALID_INPUT', 'The JSON request body must be 16 KiB or smaller.', {
              requiredAction: 'Send only the required structured fields.',
            });
          }
          text += decoder.decode(value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        reader.releaseLock();
      }
    }
    return asObject(JSON.parse(text) as unknown);
  } catch (error) {
    if (error instanceof WorkflowError) throw error;
    throw new WorkflowError(400, 'INVALID_INPUT', 'The request body must be valid JSON.', {
      requiredAction: 'Correct the JSON syntax and try again.',
    });
  }
}

export function requirePageControl(request: Request) {
  const origin = request.headers.get('origin');
  const expectedOrigin = new URL(request.url).origin;
  if (request.headers.get('x-accessible-action-ui-action') !== 'page-control' || origin !== expectedOrigin) {
    throw new WorkflowError(403, 'UNAUTHORIZED', 'This decision is available only from the ordinary shopper page.', {
      requiredAction: 'Approve or reject the exact plan on the signed-in page.',
    });
  }
}
