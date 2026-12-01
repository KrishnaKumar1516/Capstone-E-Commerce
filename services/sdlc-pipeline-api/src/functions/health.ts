import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { getServices } from '../services/registry';
import { runHttp } from '../middleware/requestLogger';

export async function health(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    let checks = { database: false, storage: false };
    let jiraConfigured = false;
    try {
      const services = getServices();
      jiraConfigured = services.jira.isConfigured();
      const results = await Promise.allSettled([
        services.database.healthCheck(),
        services.storage.healthCheck(),
      ]);
      checks = {
        database: results[0].status === 'fulfilled' && results[0].value,
        storage: results[1].status === 'fulfilled' && results[1].value,
      };
    } catch {
      // Essential provider configuration failures are reported as unhealthy.
    }
    const healthyCount = Object.values(checks).filter(Boolean).length;
    const status = healthyCount === 2 ? 'healthy' : healthyCount === 1 ? 'degraded' : 'unhealthy';
    return {
      status: status === 'unhealthy' ? 503 : 200,
      jsonBody: {
        status,
        services: {
          database: checks.database ? 'healthy' : 'unhealthy',
          storage: checks.storage ? 'healthy' : 'unhealthy',
          jira: jiraConfigured ? 'configured' : 'not-configured',
        },
      },
    };
  });
}

app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'health',
  handler: health,
});
