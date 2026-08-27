import { getPrincipal } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { getWorkspace } from '@/lib/repository';
import { createApiTelemetry, successResponse } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const telemetry = createApiTelemetry('/api/workspace', 'read_workspace');
  try {
    const principal = getPrincipal(request);
    const auditTool = new URL(request.url).searchParams.get('audit') === 'tool' ? 'get_queue_summary' : null;
    const workspace = await getWorkspace(principal, { auditTool });
    telemetry.operation = auditTool ?? 'read_workspace';
    return successResponse(workspace, telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
