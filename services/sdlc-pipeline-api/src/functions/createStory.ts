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
import { AppError } from '../errors/errorTypes';
import { getLogger } from '../logger';

const logger = getLogger('jira');

export async function createStory(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const input = await validateBody(request, createStorySchema);
    const services = getServices();
    const user = await services.auth.authenticate(request);
    const jiraIssue =
      input.source === 'Jira'
        ? await services.jira.createIssue({
            title: input.title,
            acceptanceCriteria: input.acceptanceCriteria,
            projectKey: input.sourceKey,
          })
        : undefined;
    try {
      const result = await new WorkflowService(services.database).createStory(
        input,
        user,
        jiraIssue,
      );
      return {
        status: 201,
        jsonBody: {
          ...result,
          ...(jiraIssue ? { jiraIssue: { key: jiraIssue.key, url: jiraIssue.url } } : {}),
        },
      };
    } catch (error) {
      if (jiraIssue) {
        logger.error(
          { jiraIssueKey: jiraIssue.key, error },
          'Jira issue was created but the workflow record could not be saved',
        );
        throw new AppError(
          500,
          'INTEGRATION_ERROR',
          `Jira issue ${jiraIssue.key} was created, but the workflow record could not be saved. Contact an administrator.`,
        );
      }
      throw error;
    }
  });
}

app.http('createStory', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'stories',
  handler: createStory,
});
