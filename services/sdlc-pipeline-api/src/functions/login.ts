import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { loginSchema } from '../../../shared/schemas/validation';
import { runHttp } from '../middleware/requestLogger';
import { validateBody } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function login(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const input = await validateBody(request, loginSchema);
    const { user, token } = await getServices().auth.login(input);
    return { status: 200, jsonBody: { user, token } };
  });
}

app.http('login', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/login',
  handler: login,
});
