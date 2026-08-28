import { getPrincipal } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { createApiTelemetry, successResponse } from '@/lib/http';
import { getWorkspace } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const telemetry = createApiTelemetry('/api/workspace', 'read_workspace');
  try {
    const principal = getPrincipal(request);
    return successResponse(await getWorkspace(principal), telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
