import type { IAuthService } from './interfaces/IAuthService';
import type { IDatabaseService } from './interfaces/IDatabaseService';
import type { IStorageService } from './interfaces/IStorageService';
import { JwtAuthService } from './auth';
import {
  LocalPostgresConnectionProvider,
  ManagedIdentityPostgresConnectionProvider,
  PostgresDatabaseService,
} from './database';
import {
  AzuriteBlobClientProvider,
  BlobStorageService,
  ManagedIdentityBlobClientProvider,
} from './storage';
import { loadConfig } from './config';
import { JiraRestService } from './jira';
import type { IJiraService } from './interfaces/IJiraService';

export interface ServiceRegistry {
  database: IDatabaseService;
  storage: IStorageService;
  auth: IAuthService;
  jira: IJiraService;
}

let services: ServiceRegistry | null = null;

export function registerServices(registry: ServiceRegistry): void {
  services = registry;
}

export function clearServices(): void {
  services = null;
}

export function initializeServices(): ServiceRegistry {
  const config = loadConfig();
  const local = config.environment === 'Development';
  const databaseProvider = local
    ? new LocalPostgresConnectionProvider(config)
    : new ManagedIdentityPostgresConnectionProvider(config);
  const blobProvider = local
    ? new AzuriteBlobClientProvider(config)
    : new ManagedIdentityBlobClientProvider(config);
  const database = new PostgresDatabaseService(databaseProvider.createPool());
  const storage = BlobStorageService.fromProvider(blobProvider);
  const auth = new JwtAuthService(database, config);
  const jira = new JiraRestService(config);
  services = { database, storage, auth, jira };
  return services;
}

export function getServices(): ServiceRegistry {
  return services ?? initializeServices();
}

// Validate essential provider configuration during Functions module loading,
// before the host begins serving requests. Vitest injects its own services.
if (process.env.NODE_ENV !== 'test') {
  initializeServices();
}
