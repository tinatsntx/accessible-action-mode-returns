import { getPrincipal } from '@/lib/auth';
import { errorResponse, WorkflowError } from '@/lib/errors';
import { completeSyntheticInbound, recordRejectedOperation, resetDemoWorkspace } from '@/lib/repository';
import type { Principal } from '@/lib/contracts';
import { idempotencyKey, jsonBody, requiredString, requirePageControl } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let principal: Principal | null = null;
  let operation = 'demo_request';
  let entityId: string | null = null;
  try {
    requirePageControl(request);
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    entityId = typeof body.requestId === 'string' ? body.requestId : null;

    if (operation === 'completeInbound') {
      const result = await completeSyntheticInbound(principal, {
        requestId: requiredString(body.requestId, 'requestId', 40),
        eventKey: idempotencyKey(body.eventKey),
      });
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (operation === 'reset') {
      const result = await resetDemoWorkspace(principal, {
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    throw new WorkflowError(400, 'unsupported_operation', `Unsupported demo operation: ${operation}.`);
  } catch (error) {
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, {
          operation,
          code: error.code,
          message: error.message,
          entityId,
        });
      } catch (auditError) {
        console.error('Could not audit rejected demo operation', auditError);
      }
    }
    return errorResponse(error);
  }
}
