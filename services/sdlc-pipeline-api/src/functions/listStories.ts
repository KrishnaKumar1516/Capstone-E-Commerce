import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { getServices } from '../services/registry';

export async function listStories(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const services = getServices();
    await services.auth.authenticate(request);
    const stories = await new WorkflowService(services.database).listStories();
    return { status: 200, jsonBody: { stories } };
  });
}

app.http('listStories', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'stories',
  handler: listStories,
});
