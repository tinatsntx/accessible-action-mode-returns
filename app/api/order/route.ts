import { getPrincipal } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { createApiTelemetry, successResponse } from '@/lib/http';
import { getOrder } from '@/lib/repository';
import { requiredString } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const telemetry = createApiTelemetry('/api/order', 'get_order');
  try {
    const principal = getPrincipal(request);
    const orderId = requiredString(new URL(request.url).searchParams.get('orderId'), 'orderId', 80);
    const auditTool = new URL(request.url).searchParams.get('audit') === 'tool' ? 'get_order' : null;
    return successResponse(await getOrder(principal, orderId, { auditTool }), telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
