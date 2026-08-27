import { getPrincipal } from '@/lib/auth';
import { errorResponse, WorkflowError } from '@/lib/errors';
import { completeSyntheticInbound, recordRejectedOperation, resetDemoWorkspace } from '@/lib/repository';
import type { Principal } from '@/lib/contracts';
import { createApiTelemetry, successResponse } from '@/lib/http';
import { idempotencyKey, jsonBody, requiredString, requirePageControl } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const telemetry = createApiTelemetry('/api/demo', 'demo_request');
  let principal: Principal | null = null;
  let operation = 'demo_request';
  let entityId: string | null = null;
  try {
    requirePageControl(request);
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    telemetry.operation = operation;
    entityId = typeof body.requestId === 'string' && /^[A-Za-z0-9:_-]{1,40}$/.test(body.requestId)
      ? body.requestId
      : null;

    if (operation === 'completeInbound') {
      const result = await completeSyntheticInbound(principal, {
        requestId: requiredString(body.requestId, 'requestId', 40),
        eventKey: idempotencyKey(body.eventKey),
      });
      return successResponse(result, telemetry);
    }

    if (operation === 'reset') {
      const result = await resetDemoWorkspace(principal, {
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return successResponse(result, telemetry);
    }

    throw new WorkflowError(400, 'unsupported_operation', `Unsupported demo operation: ${operation}.`);
  } catch (error) {
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, {
          operation: ['completeInbound', 'reset'].includes(operation) ? operation : 'unsupported',
          code: error.code,
          entityId,
        });
      } catch (auditError) {
        console.error(JSON.stringify({
          event: 'intake_rescue_rejection_audit_failed',
          requestId: telemetry.requestId,
          route: telemetry.route,
          operation,
          errorName: auditError instanceof Error ? auditError.name : 'UnknownError',
        }));
      }
    }
    return errorResponse(error, telemetry);
  }
}
