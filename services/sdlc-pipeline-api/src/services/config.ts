export interface AppConfig {
  environment: string;
  databaseUrl?: string;
  postgresHost?: string;
  postgresDatabase?: string;
  postgresUser?: string;
  postgresPort: number;
  storageConnectionString?: string;
  azureStorageAccount?: string;
  azureStorageBlobEndpoint?: string;
  jwtSigningSecret?: string;
  jwtIssuer: string;
  jwtAudience: string;
  jwtTtlSeconds: number;
  port: number;
  jiraDeployment?: 'cloud' | 'data_center';
  jiraBaseUrl?: string;
  jiraProjectKey?: string;
  jiraIssueType?: string;
  jiraEmail?: string;
  jiraApiToken?: string;
  jiraPersonalAccessToken?: string;
}

export function requireSetting(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  const environment = process.env.AZURE_FUNCTIONS_ENVIRONMENT ?? 'Production';
  return {
    environment,
    databaseUrl: environment === 'Development' ? process.env.DATABASE_URL : undefined,
    postgresHost: environment === 'Development' ? undefined : process.env.POSTGRES_HOST,
    postgresDatabase: environment === 'Development' ? undefined : process.env.POSTGRES_DATABASE,
    postgresUser: environment === 'Development' ? undefined : process.env.POSTGRES_USER,
    postgresPort: Number(process.env.POSTGRES_PORT ?? 5432),
    storageConnectionString:
      environment === 'Development' ? process.env.STORAGE_CONNECTION_STRING : undefined,
    azureStorageAccount:
      environment === 'Development' ? undefined : process.env.AZURE_STORAGE_ACCOUNT,
    azureStorageBlobEndpoint:
      environment === 'Development' ? undefined : process.env.AZURE_STORAGE_BLOB_ENDPOINT,
    jwtSigningSecret: process.env.JWT_SIGNING_SECRET,
    jwtIssuer: process.env.JWT_ISSUER ?? 'sdlc-pipeline-api',
    jwtAudience: process.env.JWT_AUDIENCE ?? 'sdlc-pipeline-web',
    jwtTtlSeconds: Number(process.env.JWT_TTL_SECONDS ?? 900),
    port: Number(process.env.PORT ?? 7071),
    jiraDeployment:
      process.env.JIRA_DEPLOYMENT === 'cloud' || process.env.JIRA_DEPLOYMENT === 'data_center'
        ? process.env.JIRA_DEPLOYMENT
        : undefined,
    jiraBaseUrl: process.env.JIRA_BASE_URL,
    jiraProjectKey: process.env.JIRA_PROJECT_KEY,
    jiraIssueType: process.env.JIRA_ISSUE_TYPE ?? 'Story',
    jiraEmail: process.env.JIRA_EMAIL,
    jiraApiToken: process.env.JIRA_API_TOKEN,
    jiraPersonalAccessToken: process.env.JIRA_PERSONAL_ACCESS_TOKEN,
  };
}
