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
  };
}
