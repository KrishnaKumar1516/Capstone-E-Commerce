import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { auditQuerySchema } from '../../../shared/schemas/validation';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { validateQuery } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

export async function listAudit(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const filters = validateQuery(request, auditQuerySchema);
    const services = getServices();
    await services.auth.authenticate(request);
    const events = await new WorkflowService(services.database).listAudit(filters);
    return { status: 200, jsonBody: { events } };
  });
}

app.http('listAudit', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'audit',
  handler: listAudit,
});
