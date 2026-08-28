import { getPrincipal } from '@/lib/auth';
import type { Principal } from '@/lib/contracts';
import { errorResponse, WorkflowError } from '@/lib/errors';
import { createApiTelemetry, successResponse } from '@/lib/http';
import { makeOrderStale, recordRejectedOperation, resetDemoWorkspace } from '@/lib/repository';
import { idempotencyKey, jsonBody, rejectUnknownKeys, requiredString, requirePageControl } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const telemetry = createApiTelemetry('/api/demo', 'demo_request');
  let principal: Principal | null = null;
  let operation = 'demo_request';
  try {
    requirePageControl(request);
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    telemetry.operation = operation;
    rejectUnknownKeys(body, ['operation', 'idempotencyKey']);
    const key = idempotencyKey(body.idempotencyKey);

    if (operation === 'makeStale') {
      return successResponse(await makeOrderStale(principal, { idempotencyKey: key }), telemetry);
    }
    if (operation === 'reset') {
      return successResponse(await resetDemoWorkspace(principal, { idempotencyKey: key }), telemetry);
    }
    throw new WorkflowError(400, 'INVALID_INPUT', `Unsupported demo operation: ${operation}.`, {
      requiredAction: 'Use makeStale or reset from the ordinary page.',
    });
  } catch (error) {
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, { operation, code: error.code, resourceId: 'AAM-2048' });
      } catch {
        // Preserve the page-control error if rejection auditing is unavailable.
      }
    }
    return errorResponse(error, telemetry);
  }
}
