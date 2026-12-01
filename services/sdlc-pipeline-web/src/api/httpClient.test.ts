import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpApiClient } from './httpClient';

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('HttpApiClient', () => {
  it('stores the API token and sends it when creating a Jira-backed story', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        Response.json({
          user: {
            id: 'user-1',
            name: 'Test User',
            email: 'test@example.com',
            role: 'reviewer',
          },
          token: 'signed-api-token',
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          storyId: 'story-1',
          status: 'In progress',
          currentStage: 'Requirements',
          jiraIssue: {
            key: 'COM-321',
            url: 'https://example.atlassian.net/browse/COM-321',
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const client = new HttpApiClient();

    await client.login({ email: 'test@example.com', password: 'secure-password' });
    const result = await client.createStory({
      title: 'Subscription pause',
      source: 'Jira',
      sourceKey: 'COM',
      acceptanceCriteria: 'Customers can pause for one billing cycle.',
    });

    expect(result.jiraIssue?.key).toBe('COM-321');
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/stories');
    expect(new Headers(options?.headers).get('authorization')).toBe('Bearer signed-api-token');
    expect(JSON.parse(String(options?.body))).toMatchObject({
      source: 'Jira',
      sourceKey: 'COM',
    });
  });

  it('does not make session requests when no API token is stored', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);

    await expect(new HttpApiClient().getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
