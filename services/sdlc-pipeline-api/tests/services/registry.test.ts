import { afterEach, describe, expect, it } from 'vitest';
import { clearServices, getServices } from '../../src/services/registry';

const keys = [
  'AZURE_FUNCTIONS_ENVIRONMENT',
  'DATABASE_URL',
  'POSTGRES_HOST',
  'POSTGRES_DATABASE',
  'POSTGRES_USER',
  'STORAGE_CONNECTION_STRING',
  'AZURE_STORAGE_ACCOUNT',
  'AZURE_STORAGE_BLOB_ENDPOINT',
  'JWT_SIGNING_SECRET',
];
const previous = new Map(keys.map((key) => [key, process.env[key]]));

function restoreEnvironment() {
  for (const [key, value] of previous) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe('service registry provider selection', () => {
  afterEach(() => {
    clearServices();
    restoreEnvironment();
  });

  it('auto-initializes local essential providers only for the exact Development environment', () => {
    process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Development';
    process.env.DATABASE_URL = 'postgresql://dev:dev@localhost:5432/pipeline';
    process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';
    process.env.JWT_SIGNING_SECRET = 'local-test-signing-secret-with-32-bytes-minimum';
    expect(() => getServices()).not.toThrow();
    expect(getServices().database).toBeDefined();
    expect(getServices().storage).toBeDefined();
    expect(getServices().auth).toBeDefined();
  });

  it('does not fall back to local settings for a non-Development environment', () => {
    process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Staging';
    process.env.DATABASE_URL = 'postgresql://must-not-be-used@localhost/pipeline';
    process.env.STORAGE_CONNECTION_STRING = 'UseDevelopmentStorage=true';
    process.env.JWT_SIGNING_SECRET = 'staging-test-signing-secret-with-32-bytes';
    delete process.env.POSTGRES_HOST;
    delete process.env.POSTGRES_DATABASE;
    delete process.env.POSTGRES_USER;
    delete process.env.AZURE_STORAGE_ACCOUNT;
    expect(() => getServices()).toThrow(/POSTGRES_HOST/);
  });

  it('rejects credential-bearing Blob endpoints outside Development', () => {
    process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Production';
    process.env.POSTGRES_HOST = 'sdlc-pipeline.postgres.database.azure.com';
    process.env.POSTGRES_DATABASE = 'pipeline';
    process.env.POSTGRES_USER = 'managed-identity';
    process.env.AZURE_STORAGE_BLOB_ENDPOINT =
      'https://account.blob.core.windows.net/?sig=not-allowed';
    process.env.JWT_SIGNING_SECRET = 'production-test-signing-secret-with-32-bytes';
    expect(() => getServices()).toThrow(/without embedded credentials/);
  });
});
