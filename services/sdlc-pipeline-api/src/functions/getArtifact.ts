import {
  app,
  type HttpRequest,
  type HttpResponseInit,
  type InvocationContext,
} from '@azure/functions';
import { Readable } from 'node:stream';
import { artifactParamsSchema } from '../../../shared/schemas/validation';
import { WorkflowService } from '../domain/workflowService';
import { runHttp } from '../middleware/requestLogger';
import { validateParams } from '../middleware/validateRequest';
import { getServices } from '../services/registry';

const SAFE_CONTENT_TYPES = new Set([
  'application/pdf',
  'application/octet-stream',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/markdown',
  'text/plain',
]);

export async function getArtifact(
  request: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  return runHttp(request, context, async () => {
    const { storyId, artifactId } = validateParams(
      { storyId: request.params.storyId ?? '', artifactId: request.params.artifactId ?? '' },
      artifactParamsSchema,
    );
    const services = getServices();
    await services.auth.authenticate(request);
    const artifact = await new WorkflowService(services.database).getArtifact(storyId, artifactId);
    const data = await services.storage.download('artifacts', artifact.blobName!);
    const contentType =
      artifact.contentType && SAFE_CONTENT_TYPES.has(artifact.contentType)
        ? artifact.contentType
        : 'application/octet-stream';
    const filename = artifact.name.replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 160) || 'artifact';
    return {
      status: 200,
      body: Readable.from([data]),
      headers: {
        'content-type': contentType,
        'content-disposition': `attachment; filename="${filename}"`,
        'x-content-type-options': 'nosniff',
      },
    };
  });
}

app.http('getArtifact', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'stories/{storyId}/artifacts/{artifactId}',
  handler: getArtifact,
});
