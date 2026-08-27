import { WorkflowError } from './errors';

export function asObject(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new WorkflowError(400, 'malformed_input', 'The request body must be a JSON object.');
  }
  return value as Record<string, unknown>;
}

export function requiredString(value: unknown, field: string, maxLength = 200) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new WorkflowError(400, 'malformed_input', `${field} must be a non-empty string of at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function optionalString(value: unknown, field: string, maxLength = 400) {
  if (value === undefined || value === null || value === '') return undefined;
  return requiredString(value, field, maxLength);
}

export function expectedVersion(value: unknown, field: string) {
  if (!Number.isInteger(value) || Number(value) < 1) {
    throw new WorkflowError(400, 'malformed_input', `${field} must be a positive integer.`);
  }
  return Number(value);
}

export function idempotencyKey(value: unknown) {
  const key = requiredString(value, 'idempotencyKey', 160);
  if (!/^[A-Za-z0-9:_-]{8,160}$/.test(key)) {
    throw new WorkflowError(400, 'malformed_input', 'idempotencyKey contains unsupported characters.');
  }
  return key;
}

export function optionalRequestIds(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new WorkflowError(400, 'malformed_input', 'requestIds must contain between 1 and 20 request IDs.');
  }
  const ids = value.map((item) => requiredString(item, 'requestIds[]', 40));
  if (new Set(ids).size !== ids.length) {
    throw new WorkflowError(400, 'malformed_input', 'requestIds cannot contain duplicates.');
  }
  return ids;
}

export async function jsonBody(request: Request) {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    throw new WorkflowError(415, 'unsupported_media_type', 'The request must use application/json.');
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 16_384) {
    throw new WorkflowError(413, 'request_too_large', 'The JSON request body must be 16 KiB or smaller.');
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
            throw new WorkflowError(413, 'request_too_large', 'The JSON request body must be 16 KiB or smaller.');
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
    throw new WorkflowError(400, 'malformed_json', 'The request body must be valid JSON.');
  }
}

export function requirePageControl(request: Request) {
  const origin = request.headers.get('origin');
  const expectedOrigin = new URL(request.url).origin;
  if (request.headers.get('x-intake-rescue-ui-action') !== 'page-control' || origin !== expectedOrigin) {
    throw new WorkflowError(403, 'page_control_required', 'This operation is available only from the ordinary Intake Rescue page.');
  }
}
