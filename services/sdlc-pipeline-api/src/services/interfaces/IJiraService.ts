export interface JiraIssueInput {
  title: string;
  acceptanceCriteria: string;
  projectKey: string;
}

export interface JiraIssueReference {
  id: string;
  key: string;
  url: string;
}

export interface IJiraService {
  createIssue(input: JiraIssueInput): Promise<JiraIssueReference>;
  isConfigured(): boolean;
}
