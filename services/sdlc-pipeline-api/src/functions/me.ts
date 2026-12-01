import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { runHttp } from '../middleware/requestLogger';
import { getServices } from '../services/registry';

export async function me(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const user = await getServices().auth.getCurrentUser(request);
    return { status: 200, jsonBody: { user } };
  });
}

app.http('me', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'auth/me',
  handler: me,
});
