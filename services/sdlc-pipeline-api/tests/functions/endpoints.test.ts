import { describe, expect, it, vi } from 'vitest';
import type { HttpRequest, InvocationContext } from '@azure/functions';
import { health } from '../../src/functions/health';
import { createStory } from '../../src/functions/createStory';
import { listStories } from '../../src/functions/listStories';
import { getStory } from '../../src/functions/getStory';
import { approveStage } from '../../src/functions/approveStage';
import { rejectStage } from '../../src/functions/rejectStage';
import { retryStage } from '../../src/functions/retryStage';
import { getArtifact } from '../../src/functions/getArtifact';
import { listAudit } from '../../src/functions/listAudit';
import { register } from '../../src/functions/register';
import { login } from '../../src/functions/login';
import { me } from '../../src/functions/me';
import { openApi } from '../../src/functions/openApi';
import { auth, database, jira, storage, testUser } from '../setup';
import type { AuditEvent, Artifact, Stage, StoryRecord } from '../../../shared/types/entities';
import { UnauthorizedError } from '../../src/errors/errorTypes';
import { AppError } from '../../src/errors/errorTypes';

const context = { invocationId: 'invocation-test', functionName: 'test' } as InvocationContext;
function request(
  options: {
    params?: Record<string, string>;
    query?: Record<string, string>;
    body?: unknown;
    authorization?: string;
  } = {},
): HttpRequest {
  return {
    method: 'GET',
    url: `http://localhost/api/test?${new URLSearchParams(options.query).toString()}`,
    params: options.params ?? {},
    query: new URLSearchParams(options.query),
    headers: new Headers(options.authorization ? { authorization: options.authorization } : {}),
    json: async () => options.body,
  } as unknown as HttpRequest;
}

function sampleStory(): StoryRecord {
  return {
    id: 'story-1',
    title: 'Add subscription pause',
    productArea: 'Commerce',
    currentStage: 'Requirements',
    progress: 0,
    totalStages: 1,
    updated: '2026-12-01T10:00:00.000Z',
    status: 'In progress',
    source: 'Jira',
    sourceKey: 'COM-10',
    acceptanceCriteria: 'A customer can pause their subscription.',
    description: 'Description',
    userStory: 'A subscriber can pause.',
    businessOutcome: 'Retention',
    priority: 'P1',
    targetRelease: '2027.1',
    owner: testUser.name,
    createdAt: '2026-12-01T10:00:00.000Z',
    createdBy: testUser.id,
  };
}
function sampleStage(status: Stage['status'] = 'Awaiting approval'): Stage {
  return {
    id: 'stage-1',
    storyId: 'story-1',
    name: 'Requirements',
    status,
    description: 'Scope and acceptance criteria',
    sequence: 1,
    attempt: 1,
  };
}

describe('HTTP handlers', () => {
  it('serves the OpenAPI contract to authenticated users', async () => {
    const response = await openApi(request({ authorization: 'Bearer test-token' }), context);
    expect(response.status).toBe(200);
    expect(response.jsonBody.openapi).toBe('3.0.3');
    expect(response.jsonBody.paths['/stories']).toBeDefined();

    auth.authenticate.mockRejectedValueOnce(new UnauthorizedError());
    expect((await openApi(request(), context)).status).toBe(401);
  });

  it('reports healthy services and emits 503 when all essential checks fail', async () => {
    expect((await health(request(), context)).status).toBe(200);
    storage.healthCheck.mockResolvedValueOnce(false);
    database.healthCheck = vi.fn(async () => false);
    const result = await health(request(), context);
    expect(result.status).toBe(503);
    expect(result.jsonBody).toMatchObject({ status: 'unhealthy' });
  });

  it('creates a Jira issue and linked story with initial stages', async () => {
    const input = {
      title: 'Subscription pause',
      source: 'Jira',
      sourceKey: 'COM',
      acceptanceCriteria: 'Customers can pause for one billing cycle.',
    };
    const response = await createStory(request({ body: input }), context);
    expect(response.status).toBe(201);
    expect(jira.createIssue).toHaveBeenCalledWith({
      title: input.title,
      acceptanceCriteria: input.acceptanceCriteria,
      projectKey: input.sourceKey,
    });
    expect(database.collections.get('stories')?.size).toBe(1);
    expect(database.collections.get('stages')?.size).toBe(6);
    expect(database.collections.get('stories')?.get(response.jsonBody.storyId)).toMatchObject({
      sourceKey: 'COM-321',
    });
    expect(database.collections.get('auditEvents')?.size).toBe(1);
    expect(response.jsonBody.jiraIssue).toEqual({
      key: 'COM-321',
      url: 'https://example.atlassian.net/browse/COM-321',
    });
    const invalid = await createStory(request({ body: { ...input, title: 'x' } }), context);
    expect(invalid.status).toBe(422);
  });

  it('does not create a pipeline story when Jira rejects issue creation', async () => {
    jira.createIssue.mockRejectedValueOnce(
      new AppError(502, 'INTEGRATION_ERROR', 'Could not reach Jira.'),
    );
    const response = await createStory(
      request({
        body: {
          title: 'Subscription pause',
          source: 'Jira',
          sourceKey: 'COM',
          acceptanceCriteria: 'Customers can pause for one billing cycle.',
        },
      }),
      context,
    );
    expect(response.status).toBe(502);
    expect(await database.count('stories')).toBe(0);
    expect(response.jsonBody.error.message).toBe('Could not reach Jira.');
  });

  it('lists stories and rejects requests without an authenticated user', async () => {
    expect((await listStories(request(), context)).status).toBe(200);
    auth.authenticate.mockRejectedValueOnce(new UnauthorizedError());
    const rejected = await listStories(request(), context);
    expect(rejected.status).toBe(401);
    expect(rejected.jsonBody.error.code).toBe('UNAUTHORIZED');
  });

  it('returns story detail and typed not-found errors', async () => {
    await database.create('stories', sampleStory());
    expect((await getStory(request({ params: { storyId: 'story-1' } }), context)).status).toBe(200);
    const missing = await getStory(request({ params: { storyId: 'missing' } }), context);
    expect(missing.status).toBe(404);
  });

  it('approves and rejects awaiting stages, recording the decision', async () => {
    await database.create('stories', sampleStory());
    await database.create('stages', sampleStage());
    const approved = await approveStage(
      request({
        params: { storyId: 'story-1', stageId: 'stage-1' },
        body: { reason: 'Criteria met' },
      }),
      context,
    );
    expect(approved.status).toBe(200);
    expect((approved.jsonBody.stage as Stage).status).toBe('Approved');
    expect(database.collections.get('auditEvents')?.size).toBe(1);

    await database.create('stages', { ...sampleStage(), id: 'stage-2' });
    const rejected = await rejectStage(
      request({
        params: { storyId: 'story-1', stageId: 'stage-2' },
        body: { reason: 'Needs evidence' },
      }),
      context,
    );
    expect(rejected.status).toBe(200);
    expect((rejected.jsonBody.stage as Stage).status).toBe('Rejected');
  });

  it('retries rejected stages and rejects invalid stage action bodies', async () => {
    await database.create('stories', sampleStory());
    await database.create('stages', sampleStage('Rejected'));
    const result = await retryStage(
      request({
        params: { storyId: 'story-1', stageId: 'stage-1' },
        body: { reason: 'Correcting details' },
      }),
      context,
    );
    expect(result.status).toBe(201);
    expect(result.jsonBody.attempt).toBe(2);
    const invalid = await retryStage(
      request({ params: { storyId: 'story-1', stageId: 'stage-1' }, body: {} }),
      context,
    );
    expect(invalid.status).toBe(422);
  });

  it('rejects stage decisions that violate the workflow gate', async () => {
    await database.create('stories', sampleStory());
    await database.create('stages', sampleStage('Locked'));
    const approval = await approveStage(
      request({ params: { storyId: 'story-1', stageId: 'stage-1' }, body: { reason: 'Reviewed' } }),
      context,
    );
    expect(approval.status).toBe(409);
    const invalidRejection = await rejectStage(
      request({ params: { storyId: 'story-1', stageId: 'stage-1' }, body: { reason: '' } }),
      context,
    );
    expect(invalidRejection.status).toBe(422);
  });

  it('streams a stored artifact with a safe content type and reports missing artifacts', async () => {
    const artifact: Artifact = {
      id: 'artifact-1',
      storyId: 'story-1',
      stageId: 'stage-1',
      name: 'requirements.html',
      stage: 'Requirements',
      status: 'Approved',
      updated: '2026-12-01T10:00:00.000Z',
      owner: 'Reviewer',
      verification: 'Verified',
      contentType: 'text/html',
      blobName: 'story-1/requirements',
    };
    await database.create('artifacts', artifact);
    const result = await getArtifact(
      request({ params: { storyId: artifact.storyId, artifactId: artifact.id } }),
      context,
    );
    expect(result.status).toBe(200);
    expect(result.headers?.['content-type']).toBe('application/octet-stream');
    expect(storage.download).toHaveBeenCalledWith('artifacts', artifact.blobName);
    const missing = await getArtifact(
      request({ params: { storyId: 'story-1', artifactId: 'missing' } }),
      context,
    );
    expect(missing.status).toBe(404);
  });

  it('filters audit events and validates query parameters', async () => {
    const event: AuditEvent = {
      id: 'audit-1',
      eventType: 'Stage approved',
      storyId: 'story-1',
      actor: testUser.name,
      actorId: testUser.id,
      reason: 'Complete',
      timestamp: '2026-12-01T10:00:00.000Z',
    };
    await database.create('auditEvents', event);
    expect((await listAudit(request({ query: { storyId: 'story-1' } }), context)).status).toBe(200);
    const invalid = await listAudit(request({ query: { from: 'not-a-date' } }), context);
    expect(invalid.status).toBe(422);
  });

  it('registers, logs in, and resolves the authenticated user without exposing credentials', async () => {
    const body = {
      name: 'Test Reviewer',
      email: 'reviewer@example.test',
      password: 'a-strong-password-123',
    };
    const created = await register(request({ body }), context);
    expect(created.status).toBe(201);
    expect(created.jsonBody).toEqual({ user: testUser, token: 'signed.jwt.token' });
    const loggedIn = await login(
      request({ body: { email: body.email, password: body.password } }),
      context,
    );
    expect(loggedIn.status).toBe(200);
    expect(loggedIn.jsonBody.token).toBe('signed.jwt.token');
    expect((await me(request(), context)).jsonBody).toEqual({ user: testUser });
    expect(JSON.stringify(created.jsonBody)).not.toContain(body.password);
  });

  it('returns typed validation and authentication errors for auth handlers', async () => {
    expect((await register(request({ body: {} }), context)).status).toBe(422);
    expect(
      (await login(request({ body: { email: 'not-an-email', password: '' } }), context)).status,
    ).toBe(422);
    auth.getCurrentUser.mockRejectedValueOnce(new UnauthorizedError());
    const unauthenticated = await me(request(), context);
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.jsonBody.error.code).toBe('UNAUTHORIZED');
  });
});
