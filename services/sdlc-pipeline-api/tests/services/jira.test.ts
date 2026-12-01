import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../../src/services/config';
import { JiraRestService } from '../../src/services/jira';

function config(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    environment: 'Development',
    postgresPort: 5432,
    jwtIssuer: 'issuer',
    jwtAudience: 'audience',
    jwtTtlSeconds: 900,
    port: 7071,
    jiraDeployment: 'cloud',
    jiraBaseUrl: 'https://example.atlassian.net',
    jiraProjectKey: 'COM',
    jiraIssueType: 'Story',
    jiraEmail: 'agent@example.com',
    jiraApiToken: 'cloud-secret',
    jiraPersonalAccessToken: 'dc-secret',
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('JiraRestService', () => {
  it('rejects a project key that differs from the server-configured Jira project', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    const service = new JiraRestService(config());

    await expect(
      service.createIssue({
        title: 'Subscription pause',
        acceptanceCriteria: 'Customers can pause for one billing cycle.',
        projectKey: 'OTHER',
      }),
    ).rejects.toMatchObject({ statusCode: 422, code: 'VALIDATION_ERROR' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates Jira Cloud issues using REST API v3 and account email/API-token auth', async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: '10001', key: 'COM-321' }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new JiraRestService(config());

    await expect(
      service.createIssue({
        title: 'Subscription pause',
        acceptanceCriteria: 'Customers can pause for one billing cycle.',
        projectKey: 'COM',
      }),
    ).resolves.toEqual({
      id: '10001',
      key: 'COM-321',
      url: 'https://example.atlassian.net/browse/COM-321',
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.atlassian.net/rest/api/3/issue');
    expect(options.headers.authorization).toBe(
      `Basic ${Buffer.from('agent@example.com:cloud-secret').toString('base64')}`,
    );
    expect(JSON.parse(options.body)).toMatchObject({
      fields: {
        project: { key: 'COM' },
        issuetype: { name: 'Story' },
        summary: 'Subscription pause',
        description: {
          type: 'doc',
          content: expect.arrayContaining([expect.objectContaining({ type: 'paragraph' })]),
        },
      },
    });
  });

  it('creates Data Center issues using REST API v2 and a bearer personal access token', async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: '20001', key: 'COM-322' }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new JiraRestService(
      config({
        jiraDeployment: 'data_center',
        jiraBaseUrl: 'https://jira.example.com/jira/',
      }),
    );

    await service.createIssue({
      title: 'Subscription pause',
      acceptanceCriteria: 'Customers can pause for one billing cycle.',
      projectKey: 'COM',
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://jira.example.com/jira/rest/api/2/issue');
    expect(options.headers.authorization).toBe('Bearer dc-secret');
    expect(JSON.parse(options.body).fields.description).toContain('Acceptance criteria:');
  });

  it('reports safe integration errors when credentials or Jira are unavailable', async () => {
    const missingCredentials = new JiraRestService(config({ jiraApiToken: undefined }));
    await expect(
      missingCredentials.createIssue({
        title: 'A story',
        acceptanceCriteria: 'A criterion.',
        projectKey: 'COM',
      }),
    ).rejects.toMatchObject({ statusCode: 503, code: 'INTEGRATION_ERROR' });

    const fetchMock = vi.fn(async () => new Response('private response body', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    const failedRequest = new JiraRestService(config());
    await expect(
      failedRequest.createIssue({
        title: 'A story',
        acceptanceCriteria: 'A criterion.',
        projectKey: 'COM',
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'INTEGRATION_ERROR' });
  });
});
