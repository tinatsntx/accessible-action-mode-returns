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
import { createApiTelemetry, successResponse } from '@/lib/http';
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
  const telemetry = createApiTelemetry('/api/recovery', 'get_recovery_batch');
  try {
    const principal = getPrincipal(request);
    const batchId = requiredString(new URL(request.url).searchParams.get('batchId'), 'batchId', 80);
    const result = await inspectRecoveryBatch(principal, batchId);
    return successResponse(result, telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}

export async function POST(request: Request) {
  const telemetry = createApiTelemetry('/api/recovery', 'recovery_request');
  let principal: Principal | null = null;
  let operation = 'recovery_request';
  let entityId: string | null = null;
  try {
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    telemetry.operation = operation;
    entityId = typeof body.batchId === 'string' && /^[A-Za-z0-9:_-]{1,80}$/.test(body.batchId)
      ? body.batchId
      : null;

    if (operation === 'stage') {
      const result = await stageRecoveryPlan(principal, {
        expectedQueueRevision: requiredString(body.expectedQueueRevision, 'expectedQueueRevision', 80),
        requestIds: optionalRequestIds(body.requestIds),
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return successResponse(result, telemetry);
    }

    if (operation === 'apply') {
      const result = await applyRecoveryBatch(principal, {
        batchId: requiredString(body.batchId, 'batchId', 80),
        expectedBatchVersion: expectedVersion(body.expectedBatchVersion, 'expectedBatchVersion'),
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      });
      return successResponse(result, telemetry);
    }

    if (operation === 'approve' || operation === 'reject') {
      requirePageControl(request);
      const result = await decideRecoveryBatch(principal, {
        batchId: requiredString(body.batchId, 'batchId', 80),
        expectedBatchVersion: expectedVersion(body.expectedBatchVersion, 'expectedBatchVersion'),
        decision: operation,
        reason: optionalString(body.reason, 'reason', 400),
      });
      return successResponse(result, telemetry);
    }

    throw new WorkflowError(400, 'unsupported_operation', `Unsupported recovery operation: ${operation}.`);
  } catch (error) {
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, {
          operation: ['stage', 'apply', 'approve', 'reject'].includes(operation) ? operation : 'unsupported',
          code: error.code,
          entityId,
          toolName: operation === 'stage' ? 'stage_recovery_plan' : operation === 'apply' ? 'apply_approved_recovery_batch' : null,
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
