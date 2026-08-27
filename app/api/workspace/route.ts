import { getPrincipal } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { getWorkspace } from '@/lib/repository';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const principal = getPrincipal(request);
    const auditTool = new URL(request.url).searchParams.get('audit') === 'tool' ? 'get_queue_summary' : null;
    const workspace = await getWorkspace(principal, { auditTool });
    return Response.json(workspace, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
