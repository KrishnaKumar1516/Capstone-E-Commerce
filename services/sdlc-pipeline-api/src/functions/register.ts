import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { createAccountSchema } from '../../../shared/schemas/validation';
import { runHttp } from '../middleware/requestLogger';
import { validateBody } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function register(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const input = await validateBody(request, createAccountSchema);
    const services = getServices();
    const user = await services.auth.createAccount(input);
    const session = await services.auth.login({ email: input.email, password: input.password });
    return { status: 201, jsonBody: { user, token: session.token } };
  });
}

app.http('register', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/register',
  handler: register,
});
