import { AuthenticationError } from './auth';
import type { ApiFailure } from './contracts';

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

export function errorResponse(error: unknown) {
  if (error instanceof WorkflowError || error instanceof AuthenticationError) {
    const body: ApiFailure = {
      error: {
        code: error.code,
        message: error.message,
        ...('details' in error && error.details ? { details: error.details } : {}),
      },
    };
    return Response.json(body, { status: error.status });
  }

  console.error('Unhandled Intake Rescue error', error);
  return Response.json(
    { error: { code: 'internal_error', message: 'The demo workflow could not complete this request.' } } satisfies ApiFailure,
    { status: 500 },
  );
}
