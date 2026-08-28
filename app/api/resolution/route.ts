import { getPrincipal } from '@/lib/auth';
import type { Principal } from '@/lib/contracts';
import { errorResponse, WorkflowError } from '@/lib/errors';
import { createApiTelemetry, successResponse } from '@/lib/http';
import {
  applyApprovedResolution,
  decideResolutionPlan,
  getResolutionPlan,
  recordRejectedOperation,
  stageResolutionPlan,
} from '@/lib/repository';
import {
  idempotencyKey,
  jsonBody,
  optionalString,
  orderVersion,
  planVersion,
  rejectUnknownKeys,
  requiredString,
  requirePageControl,
  resolutionIntents,
  returnMethodPreference,
} from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const telemetry = createApiTelemetry('/api/resolution', 'get_resolution_plan');
  try {
    const principal = getPrincipal(request);
    const url = new URL(request.url);
    const planId = requiredString(url.searchParams.get('planId'), 'planId', 80);
    const auditTool = url.searchParams.get('audit') === 'tool' ? 'get_resolution_plan' : null;
    return successResponse(await getResolutionPlan(principal, planId, { auditTool }), telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}

export async function POST(request: Request) {
  const telemetry = createApiTelemetry('/api/resolution', 'resolution_request');
  let principal: Principal | null = null;
  let operation = 'resolution_request';
  let resourceId: string | null = null;
  try {
    principal = getPrincipal(request);
    const body = await jsonBody(request);
    operation = requiredString(body.operation, 'operation', 40);
    telemetry.operation = operation;
    resourceId = typeof body.planId === 'string' ? body.planId : typeof body.orderId === 'string' ? body.orderId : null;

    if (operation === 'stage') {
      rejectUnknownKeys(body, ['operation', 'orderId', 'expectedOrderVersion', 'intents', 'preferredReturnMethod']);
      return successResponse(await stageResolutionPlan(principal, {
        orderId: requiredString(body.orderId, 'orderId', 80),
        expectedOrderVersion: orderVersion(body.expectedOrderVersion),
        intents: resolutionIntents(body.intents),
        preferredReturnMethod: returnMethodPreference(body.preferredReturnMethod),
      }), telemetry);
    }

    if (operation === 'apply') {
      rejectUnknownKeys(body, ['operation', 'planId', 'expectedPlanVersion', 'idempotencyKey']);
      return successResponse(await applyApprovedResolution(principal, {
        planId: requiredString(body.planId, 'planId', 80),
        expectedPlanVersion: planVersion(body.expectedPlanVersion),
        idempotencyKey: idempotencyKey(body.idempotencyKey),
      }), telemetry);
    }

    if (operation === 'approve' || operation === 'reject') {
      requirePageControl(request);
      rejectUnknownKeys(body, ['operation', 'planId', 'expectedPlanVersion', 'reason']);
      return successResponse(await decideResolutionPlan(principal, {
        planId: requiredString(body.planId, 'planId', 80),
        expectedPlanVersion: planVersion(body.expectedPlanVersion),
        decision: operation,
        reason: optionalString(body.reason, 'reason', 400),
      }), telemetry);
    }

    throw new WorkflowError(400, 'INVALID_INPUT', `Unsupported resolution operation: ${operation}.`, {
      requiredAction: 'Use stage, apply, approve, or reject.',
    });
  } catch (error) {
    if (principal && error instanceof WorkflowError) {
      try {
        await recordRejectedOperation(principal, {
          operation: ['stage', 'apply', 'approve', 'reject'].includes(operation) ? operation : 'unsupported',
          code: error.code,
          resourceId,
          toolName: operation === 'stage'
            ? 'stage_resolution_plan'
            : operation === 'apply'
              ? 'apply_approved_resolution'
              : null,
        });
      } catch (auditError) {
        console.error(JSON.stringify({
          event: 'accessible_action_mode_rejection_audit_failed',
          requestId: telemetry.requestId,
          operation,
          errorName: auditError instanceof Error ? auditError.name : 'UnknownError',
        }));
      }
    }
    return errorResponse(error, telemetry);
  }
}
