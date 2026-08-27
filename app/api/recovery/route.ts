import { getPrincipal } from '@/lib/auth';
import { errorResponse, WorkflowError } from '@/lib/errors';
import {
  applyRecoveryBatch,
  decideRecoveryBatch,
  inspectRecoveryBatch,
  recordRejectedOperation,
  stageRecoveryPlan,
} from '@/lib/repository';
import type { Principal } from '@/lib/contracts';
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
  let principal: Principal | null = null;
  let operation = 'recovery_request';
  let entityId: string | null = null;
  try {
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    entityId = typeof body.batchId === 'string' ? body.batchId : null;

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
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, {
          operation,
          code: error.code,
          message: error.message,
          entityId,
          toolName: operation === 'stage' ? 'stage_recovery_plan' : operation === 'apply' ? 'apply_approved_recovery_batch' : null,
        });
      } catch (auditError) {
        console.error('Could not audit rejected recovery operation', auditError);
      }
    }
    return errorResponse(error);
  }
}
