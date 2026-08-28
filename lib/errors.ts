import { AuthenticationError } from './auth';
import type { ApiFailure } from './contracts';
import { apiResponseHeaders, logApiResult, type ApiTelemetry } from './http';

type WorkflowErrorOptions = {
  resourceId?: string;
  currentVersion?: string;
  requiredAction?: string;
  retryable?: boolean;
  details?: Record<string, unknown>;
};

export class WorkflowError extends Error {
  readonly resourceId?: string;
  readonly currentVersion?: string;
  readonly requiredAction: string;
  readonly retryable: boolean;
  readonly details?: Record<string, unknown>;

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    options: WorkflowErrorOptions = {},
  ) {
    super(message);
    this.resourceId = options.resourceId;
    this.currentVersion = options.currentVersion;
    this.requiredAction = options.requiredAction ?? 'Refresh the workspace and try again.';
    this.retryable = options.retryable ?? false;
    this.details = options.details;
  }
}

export function errorResponse(error: unknown, telemetry: ApiTelemetry) {
  if (error instanceof WorkflowError || error instanceof AuthenticationError) {
    const body: ApiFailure = {
      error: {
        code: error.code,
        message: error.message,
        ...('resourceId' in error && error.resourceId ? { resourceId: error.resourceId } : {}),
        ...('currentVersion' in error && error.currentVersion ? { currentVersion: error.currentVersion } : {}),
        requiredAction: error.requiredAction,
        retryable: error.retryable,
        ...('details' in error && error.details ? { details: error.details } : {}),
      },
    };
    logApiResult(telemetry, error.status, error.code);
    return Response.json(body, { status: error.status, headers: apiResponseHeaders(telemetry.requestId) });
  }

  console.error(JSON.stringify({
    event: 'accessible_action_mode_unhandled_error',
    requestId: telemetry.requestId,
    route: telemetry.route,
    operation: telemetry.operation,
    errorName: error instanceof Error ? error.name : 'UnknownError',
  }));
  logApiResult(telemetry, 500, 'INTERNAL_ERROR');
  return Response.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'The synthetic return workflow could not complete this request.',
        requiredAction: 'Refresh the workspace. If the problem continues, reset the synthetic demo.',
        retryable: true,
      },
    } satisfies ApiFailure,
    { status: 500, headers: apiResponseHeaders(telemetry.requestId) },
  );
}
