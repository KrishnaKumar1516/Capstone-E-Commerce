import type { HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { getLogger } from '../logger';
import { handleError } from '../errors/errorHandler';

const logger = getLogger('http');

export function logRequest(
  request: HttpRequest,
  response: HttpResponseInit,
  context: InvocationContext,
  startedAt: number,
): void {
  let path = '/';
  try {
    path = new URL(request.url).pathname;
  } catch {
    // Keep malformed URL values out of structured logs.
  }
  logger.info(
    {
      method: request.method,
      path,
      status: response.status ?? 200,
      durationMs: Date.now() - startedAt,
      invocationId: context.invocationId,
      functionName: context.functionName,
    },
    'HTTP request completed',
  );
}

export async function runHttp(
  request: HttpRequest,
  context: InvocationContext,
  handler: () => Promise<HttpResponseInit>,
): Promise<HttpResponseInit> {
  const startedAt = Date.now();
  let response: HttpResponseInit;
  try {
    response = await handler();
  } catch (error) {
    response = handleError(error, context);
  }
  logRequest(request, response, context, startedAt);
  return response;
}
