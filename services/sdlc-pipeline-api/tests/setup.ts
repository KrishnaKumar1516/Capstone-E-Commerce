import { afterEach, beforeEach, vi } from 'vitest';
import { registerServices, clearServices } from '../src/services/registry';
import { MockDatabaseService } from './mocks/mockDatabase';

export const testUser = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Test Reviewer',
  email: 'reviewer@example.test',
  role: 'reviewer' as const,
};

export let database: MockDatabaseService;
export const auth = {
  createAccount: vi.fn(async () => testUser),
  login: vi.fn(async () => ({ user: testUser, token: 'signed.jwt.token' })),
  authenticate: vi.fn(async () => testUser),
  getCurrentUser: vi.fn(async () => testUser),
};
export const storage = {
  upload: vi.fn(async (_container: string, name: string) => name),
  download: vi.fn(async () => Buffer.from('safe artifact content')),
  list: vi.fn(async () => []),
  delete: vi.fn(async () => undefined),
  healthCheck: vi.fn(async () => true),
};
export const jira = {
  createIssue: vi.fn(async () => ({
    id: 'jira-id-123',
    key: 'COM-321',
    url: 'https://example.atlassian.net/browse/COM-321',
  })),
  isConfigured: vi.fn(() => true),
};

beforeEach(() => {
  database = new MockDatabaseService();
  vi.clearAllMocks();
  registerServices({
    database,
    auth,
    storage,
    jira,
  });
});

afterEach(() => clearServices());
