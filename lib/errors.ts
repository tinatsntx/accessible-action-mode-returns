import { AuthenticationError } from './auth';
import type { ApiFailure } from './contracts';
import { apiResponseHeaders, logApiResult, type ApiTelemetry } from './http';

export class WorkflowError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export function errorResponse(error: unknown, telemetry: ApiTelemetry) {
  if (error instanceof WorkflowError || error instanceof AuthenticationError) {
    const body: ApiFailure = {
      error: {
        code: error.code,
        message: error.message,
        ...('details' in error && error.details ? { details: error.details } : {}),
      },
    };
    logApiResult(telemetry, error.status, error.code);
    return Response.json(body, { status: error.status, headers: apiResponseHeaders(telemetry.requestId) });
  }

  console.error(JSON.stringify({
    event: 'intake_rescue_unhandled_error',
    requestId: telemetry.requestId,
    route: telemetry.route,
    operation: telemetry.operation,
    errorName: error instanceof Error ? error.name : 'UnknownError',
  }));
  logApiResult(telemetry, 500, 'internal_error');
  return Response.json(
    { error: { code: 'internal_error', message: 'The demo workflow could not complete this request.' } } satisfies ApiFailure,
    { status: 500, headers: apiResponseHeaders(telemetry.requestId) },
  );
}
