import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import openApiDocument from '../../openapi.json';
import { runHttp } from '../middleware/requestLogger';
import { getServices } from '../services/registry';

export async function openApi(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    await getServices().auth.authenticate(request);
    return {
      status: 200,
      jsonBody: openApiDocument,
      headers: { 'cache-control': 'private, max-age=300' },
    };
  });
}

app.http('openApi', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'openapi.json',
  handler: openApi,
});
