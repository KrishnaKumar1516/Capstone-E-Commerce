import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { storyIdParamsSchema } from '../../../shared/schemas/validation';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { validateParams } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function getStory(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const { storyId } = validateParams(
      { storyId: request.params.storyId ?? '' },
      storyIdParamsSchema,
    );
    const services = getServices();
    await services.auth.authenticate(request);
    const story = await new WorkflowService(services.database).getStory(storyId);
    return { status: 200, jsonBody: story };
  });
}

app.http('getStory', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'stories/{storyId}',
  handler: getStory,
});
