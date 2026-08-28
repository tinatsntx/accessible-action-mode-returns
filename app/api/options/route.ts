import { getPrincipal } from '@/lib/auth';
import { errorResponse } from '@/lib/errors';
import { createApiTelemetry, successResponse } from '@/lib/http';
import { getOptions } from '@/lib/repository';
import { itemIds, jsonBody, orderVersion, rejectUnknownKeys, requiredString } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const telemetry = createApiTelemetry('/api/options', 'get_return_exchange_options');
  try {
    const principal = getPrincipal(request);
    const body = await jsonBody(request);
    rejectUnknownKeys(body, ['orderId', 'itemIds', 'expectedOrderVersion']);
    const result = await getOptions(
      principal,
      {
        orderId: requiredString(body.orderId, 'orderId', 80),
        itemIds: itemIds(body.itemIds),
        expectedOrderVersion: orderVersion(body.expectedOrderVersion),
      },
      { auditTool: 'get_return_exchange_options' },
    );
    return successResponse(result, telemetry);
  } catch (error) {
    return errorResponse(error, telemetry);
  }
}
