import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { stageActionSchema, stageParamsSchema } from '../../../shared/schemas/validation';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { validateBody, validateParams } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function approveStage(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const params = validateParams(
      { storyId: request.params.storyId ?? '', stageId: request.params.stageId ?? '' },
      stageParamsSchema,
    );
    const input = await validateBody(request, stageActionSchema);
    const services = getServices();
    const user = await services.auth.authenticate(request);
    const result = await new WorkflowService(services.database).approveStage(
      params.storyId,
      params.stageId,
      input.reason,
      user,
    );
    return { status: 200, jsonBody: result };
  });
}

app.http('approveStage', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'stories/{storyId}/stages/{stageId}/approve',
  handler: approveStage,
});
