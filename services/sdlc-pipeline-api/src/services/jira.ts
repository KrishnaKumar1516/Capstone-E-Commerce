import type { AppConfig } from './config';
import type { IJiraService, JiraIssueInput, JiraIssueReference } from './interfaces/IJiraService';
import { AppError } from '../errors/errorTypes';

interface JiraCreateIssueResponse {
  id?: string;
  key?: string;
}

function requiredSetting(value: string | undefined, name: string): string {
  if (!value) {
    throw new AppError(503, 'INTEGRATION_ERROR', `Jira integration is missing ${name}.`);
  }
  return value;
}

function normalizedBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(503, 'INTEGRATION_ERROR', 'Jira base URL must be a valid URL.');
  }
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    (url.protocol === 'http:' && !isLoopback) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new AppError(
      503,
      'INTEGRATION_ERROR',
      'Jira base URL must use HTTPS and must not contain credentials or query parameters.',
    );
  }
  return url.toString().replace(/\/+$/, '');
}

function cloudDescription(acceptanceCriteria: string) {
  return {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Acceptance criteria' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: acceptanceCriteria }],
      },
    ],
  };
}

export class JiraRestService implements IJiraService {
  constructor(private readonly config: AppConfig) {}

  isConfigured(): boolean {
    const sharedSettings =
      Boolean(this.config.jiraBaseUrl) &&
      Boolean(this.config.jiraProjectKey) &&
      /^[A-Z][A-Z0-9]{1,9}$/.test(this.config.jiraProjectKey ?? '');
    if (this.config.jiraDeployment === 'cloud') {
      return sharedSettings && Boolean(this.config.jiraEmail) && Boolean(this.config.jiraApiToken);
    }
    if (this.config.jiraDeployment === 'data_center') {
      return sharedSettings && Boolean(this.config.jiraPersonalAccessToken);
    }
    return false;
  }

  async createIssue(input: JiraIssueInput): Promise<JiraIssueReference> {
    const deployment = this.config.jiraDeployment;
    if (deployment !== 'cloud' && deployment !== 'data_center') {
      throw new AppError(
        503,
        'INTEGRATION_ERROR',
        'Jira deployment must be configured as cloud or data_center.',
      );
    }

    const baseUrl = normalizedBaseUrl(requiredSetting(this.config.jiraBaseUrl, 'JIRA_BASE_URL'));
    const projectKey = requiredSetting(this.config.jiraProjectKey, 'JIRA_PROJECT_KEY');
    if (input.projectKey !== projectKey) {
      throw new AppError(
        422,
        'VALIDATION_ERROR',
        'Jira project key does not match the project configured on the API server.',
      );
    }
    const issueType = this.config.jiraIssueType ?? 'Story';
    if (!/^[A-Z][A-Z0-9]{1,9}$/.test(projectKey)) {
      throw new AppError(
        503,
        'INTEGRATION_ERROR',
        'JIRA_PROJECT_KEY must be an uppercase Jira project key.',
      );
    }

    const endpointVersion = deployment === 'cloud' ? '3' : '2';
    const headers: Record<string, string> = {
      accept: 'application/json',
      'content-type': 'application/json',
    };
    if (deployment === 'cloud') {
      const email = requiredSetting(this.config.jiraEmail, 'JIRA_EMAIL');
      const token = requiredSetting(this.config.jiraApiToken, 'JIRA_API_TOKEN');
      headers.authorization = `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;
    } else {
      const token = requiredSetting(
        this.config.jiraPersonalAccessToken,
        'JIRA_PERSONAL_ACCESS_TOKEN',
      );
      headers.authorization = `Bearer ${token}`;
    }

    const fields = {
      project: { key: projectKey },
      summary: input.title,
      issuetype: { name: issueType },
      description:
        deployment === 'cloud'
          ? cloudDescription(input.acceptanceCriteria)
          : `Acceptance criteria:\n${input.acceptanceCriteria}`,
    };

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/rest/api/${endpointVersion}/issue`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ fields }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new AppError(
        502,
        'INTEGRATION_ERROR',
        'Could not reach Jira to create the issue. Check the Jira URL and try again.',
      );
    }

    if (!response.ok) {
      throw new AppError(
        502,
        'INTEGRATION_ERROR',
        `Jira rejected issue creation (HTTP ${response.status}). Check the Jira credentials, project, and issue type.`,
      );
    }

    let issue: JiraCreateIssueResponse;
    try {
      issue = (await response.json()) as JiraCreateIssueResponse;
    } catch {
      throw new AppError(
        502,
        'INTEGRATION_ERROR',
        'Jira returned an invalid response after issue creation.',
      );
    }
    if (!issue.id || !issue.key) {
      throw new AppError(
        502,
        'INTEGRATION_ERROR',
        'Jira response did not include the created issue identifier.',
      );
    }

    return {
      id: issue.id,
      key: issue.key,
      url: `${baseUrl}/browse/${encodeURIComponent(issue.key)}`,
    };
  }
}
