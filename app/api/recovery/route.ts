import { getPrincipal } from '@/lib/auth';
import { errorResponse, WorkflowError } from '@/lib/errors';
import {
  applyRecoveryBatch,
  decideRecoveryBatch,
  inspectRecoveryBatch,
  stageRecoveryPlan,
} from '@/lib/repository';
import {
  expectedVersion,
  idempotencyKey,
  jsonBody,
  optionalRequestIds,
  optionalString,
  requiredString,
  requirePageControl,
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const principal = getPrincipal(request);
    const batchId = requiredString(new URL(request.url).searchParams.get('batchId'), 'batchId', 80);
    const result = await inspectRecoveryBatch(principal, batchId);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const principal = getPrincipal(request);
    const body = await jsonBody(request);
    const operation = requiredString(body.operation, 'operation', 40);

    if (operation === 'stage') {
      const result = await stageRecoveryPlan(principal, {
        expectedQueueRevision: requiredString(body.expectedQueueRevision, 'expectedQueueRevision', 80),
        requestIds: optionalRequestIds(body.requestIds),
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (operation === 'apply') {
      const result = await applyRecoveryBatch(principal, {
        batchId: requiredString(body.batchId, 'batchId', 80),
        expectedBatchVersion: expectedVersion(body.expectedBatchVersion, 'expectedBatchVersion'),
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (operation === 'approve' || operation === 'reject') {
      requirePageControl(request);
      const result = await decideRecoveryBatch(principal, {
        batchId: requiredString(body.batchId, 'batchId', 80),
        expectedBatchVersion: expectedVersion(body.expectedBatchVersion, 'expectedBatchVersion'),
        decision: operation,
        reason: optionalString(body.reason, 'reason', 400),
      });
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    throw new WorkflowError(400, 'unsupported_operation', `Unsupported recovery operation: ${operation}.`);
  } catch (error) {
    return errorResponse(error);
  }
}
