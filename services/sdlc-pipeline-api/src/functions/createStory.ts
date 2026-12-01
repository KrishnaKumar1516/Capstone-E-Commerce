import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { createStorySchema } from '../../../shared/schemas/validation';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { validateBody } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function createStory(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const input = await validateBody(request, createStorySchema);
    const services = getServices();
    const user = await services.auth.authenticate(request);
    const result = await new WorkflowService(services.database).createStory(input, user);
    return { status: 201, jsonBody: result };
  });
}

app.http('createStory', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'stories',
  handler: createStory,
});
