export type ApiTelemetry = {
  requestId: string;
  route: string;
  operation: string;
};

export function createApiTelemetry(route: string, operation: string): ApiTelemetry {
  return { requestId: crypto.randomUUID(), route, operation };
}

export function apiResponseHeaders(requestId: string) {
  return {
    'Cache-Control': 'no-store, max-age=0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Accessible-Action-Request-Id': requestId,
  };
}

export function logApiResult(telemetry: ApiTelemetry, status: number, code = 'OK') {
  console.info(JSON.stringify({
    event: 'accessible_action_mode_api_result',
    requestId: telemetry.requestId,
    route: telemetry.route,
    operation: telemetry.operation,
    status,
    code,
  }));
}

export function successResponse<T>(value: T, telemetry: ApiTelemetry) {
  logApiResult(telemetry, 200);
  return Response.json(value, { headers: apiResponseHeaders(telemetry.requestId) });
}
