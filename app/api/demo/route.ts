import { getPrincipal } from '@/lib/auth';
import { errorResponse, WorkflowError } from '@/lib/errors';
import { completeSyntheticInbound, resetDemoWorkspace } from '@/lib/repository';
import { idempotencyKey, jsonBody, requiredString, requirePageControl } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    requirePageControl(request);
    const principal = getPrincipal(request);
    const body = await jsonBody(request);
    const operation = requiredString(body.operation, 'operation', 40);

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
    return errorResponse(error);
  }
}
