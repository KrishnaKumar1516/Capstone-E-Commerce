import type {
  ApiClient,
  Artifact,
  AuditFilters,
  CreateAccountInput,
  CreateStoryInput,
  CurrentUser,
  HealthResponse,
  LoginInput,
  StageActionInput,
  StageActionResponse,
  Story,
  StoryDetail,
  RetryStageResponse,
} from './types';
import { honorPreviewState } from './previewState';
import {
  checkoutDetail,
  checkoutStages,
  createStoryDetail,
  initialAuditEvents,
  initialStories,
} from '../mocks/data';

const authStorageKey = 'northstar-session';
const seededUser: CurrentUser = {
  id: 'user-alex',
  name: 'Alex Morgan',
  email: 'alex.morgan@northstar.example',
  role: 'Product operations',
};
const stories: Story[] = [...initialStories];
const details = new Map<string, StoryDetail>([['US-284', checkoutDetail]]);
let generatedId = 320;

interface StoredAccount extends CurrentUser {
  password: string;
}

let localAccounts: StoredAccount[] = [{ ...seededUser, password: 'Northstar2026!' }];

function readAccounts(): StoredAccount[] {
  return localAccounts;
}

function saveAccounts(accounts: StoredAccount[]): void {
  localAccounts = accounts;
}

function getSession(): CurrentUser | null {
  const saved = window.localStorage.getItem(authStorageKey);
  if (saved === null) {
    window.localStorage.setItem(authStorageKey, JSON.stringify(seededUser));
    return seededUser;
  }
  if (saved === 'logged-out') return null;
  try {
    return JSON.parse(saved) as CurrentUser;
  } catch {
    return null;
  }
}

function requireReason(input: StageActionInput): void {
  if (input.reason.trim().length < 8)
    throw new Error('Add a reason of at least 8 characters to record this decision.');
}

function findStoryDetail(storyId: string): StoryDetail | undefined {
  const cached = details.get(storyId);
  if (cached) return cached;
  const story = stories.find((candidate) => candidate.id === storyId);
  if (!story) return undefined;
  const detail = createStoryDetail(story);
  details.set(storyId, detail);
  return detail;
}

async function state<T>(data: T, emptyValue: T): Promise<T> {
  return honorPreviewState(data, emptyValue);
}

function stageAction(
  storyId: string,
  stageId: string,
  input: StageActionInput,
  decision: 'Approved' | 'Rejected',
): StageActionResponse {
  requireReason(input);
  const detail = findStoryDetail(storyId);
  if (!detail) throw new Error(`Story ${storyId} was not found.`);
  const stage = detail.stages.find((candidate) => candidate.id === stageId);
  if (!stage || stage.status === 'Locked')
    throw new Error('This stage is not available for a decision.');
  stage.status = decision;
  const event = {
    id: `audit-${Date.now()}`,
    eventType:
      decision === 'Approved' ? ('Stage approved' as const) : ('Artifact rejected' as const),
    storyId,
    actor: getSession()?.name ?? 'Alex Morgan',
    reason: input.reason,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
  };
  detail.audit.unshift(event);
  const nextStage =
    decision === 'Approved' ? (detail.stages[detail.stages.indexOf(stage) + 1] ?? null) : null;
  if (nextStage) nextStage.status = 'Awaiting approval';
  return { stage, nextStage, auditEvent: event };
}

export const mockClient: ApiClient = {
  async health(): Promise<HealthResponse> {
    return state(
      {
        status: 'healthy',
        services: { database: 'connected', storage: 'connected', jira: 'not-configured' },
      },
      {
        status: 'healthy',
        services: { database: 'unknown', storage: 'unknown', jira: 'not-configured' },
      },
    );
  },
  async createStory(input: CreateStoryInput) {
    const id = `US-${++generatedId}`;
    const story: Story = {
      id,
      title: input.title,
      productArea: 'Commerce',
      currentStage: 'Requirements Review',
      progress: 1,
      totalStages: 6,
      updated: 'Just now',
      status: 'In review',
    };
    stories.unshift(story);
    const detail = createStoryDetail(story);
    detail.story.source = input.source;
    detail.story.sourceKey =
      input.source === 'Jira' ? `${input.sourceKey}-${generatedId}` : input.sourceKey;
    detail.story.userStory = input.acceptanceCriteria;
    details.set(id, detail);
    return state(
      { storyId: id, status: story.status, currentStage: story.currentStage },
      { storyId: '', status: 'In review', currentStage: '' },
    );
  },
  async listStories() {
    return state(stories, []);
  },
  async getStory(storyId: string) {
    const detail = findStoryDetail(storyId);
    if (!detail) throw new Error(`Story ${storyId} was not found.`);
    return state(detail, { ...detail, stages: [], artifacts: [], audit: [] });
  },
  async approveStage(storyId: string, stageId: string, input: StageActionInput) {
    return state(stageAction(storyId, stageId, input, 'Approved'), {
      stage: { ...checkoutStages[0], status: 'Locked' },
      nextStage: null,
      auditEvent: initialAuditEvents[0],
    });
  },
  async rejectStage(storyId: string, stageId: string, input: StageActionInput) {
    return state(stageAction(storyId, stageId, input, 'Rejected'), {
      stage: { ...checkoutStages[0], status: 'Locked' },
      nextStage: null,
      auditEvent: initialAuditEvents[0],
    });
  },
  async retryStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<RetryStageResponse> {
    requireReason(input);
    const detail = findStoryDetail(storyId);
    if (!detail) throw new Error(`Story ${storyId} was not found.`);
    const stage = detail.stages.find((candidate) => candidate.id === stageId);
    if (!stage) throw new Error('The requested stage was not found.');
    stage.status = 'In progress';
    const auditEvent = {
      id: `audit-${Date.now()}`,
      eventType: 'Retry started' as const,
      storyId,
      actor: getSession()?.name ?? 'Alex Morgan',
      reason: input.reason,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
    };
    detail.audit.unshift(auditEvent);
    return state(
      { stage, attempt: 2, auditEvent },
      { stage: { ...stage, status: 'Locked' }, attempt: 0, auditEvent: initialAuditEvents[2] },
    );
  },
  async getArtifact(storyId: string, artifactId: string): Promise<Artifact> {
    const detail = findStoryDetail(storyId);
    if (!detail) throw new Error(`Story ${storyId} was not found.`);
    const artifact = detail.artifacts.find((candidate) => candidate.id === artifactId);
    if (!artifact) throw new Error(`Artifact ${artifactId} was not found.`);
    return state(artifact, { ...artifact, name: '' });
  },
  async listAuditEvents(filters?: AuditFilters) {
    const dynamicEvents = Array.from(details.values())
      .flatMap((detail) => detail.audit)
      .filter((event) => !initialAuditEvents.some((initialEvent) => initialEvent.id === event.id));
    const filtered = [...initialAuditEvents, ...dynamicEvents].filter(
      (event) =>
        (!filters?.storyId || event.storyId === filters.storyId) &&
        (!filters?.eventType || event.eventType === filters.eventType) &&
        (!filters?.from || event.timestamp >= filters.from) &&
        (!filters?.to || event.timestamp <= filters.to),
    );
    return state(filtered, []);
  },
  async login(input: LoginInput) {
    const account = readAccounts().find(
      (candidate) =>
        candidate.email.toLowerCase() === input.email.trim().toLowerCase() &&
        candidate.password === input.password,
    );
    if (!account) throw new Error('Email or password is incorrect.');
    const { password: _password, ...user } = account;
    window.localStorage.setItem(authStorageKey, JSON.stringify(user));
    return user;
  },
  async createAccount(input: CreateAccountInput) {
    const accounts = readAccounts();
    if (
      accounts.some((account) => account.email.toLowerCase() === input.email.trim().toLowerCase())
    ) {
      throw new Error('An account already exists for this email address.');
    }
    const user: StoredAccount = {
      id: `user-${Date.now()}`,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: 'Product operations',
      password: input.password,
    };
    saveAccounts([...accounts, user]);
    window.localStorage.setItem(
      authStorageKey,
      JSON.stringify({ id: user.id, name: user.name, email: user.email, role: user.role }),
    );
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  },
  async getCurrentUser() {
    return getSession();
  },
  async logout() {
    window.localStorage.setItem(authStorageKey, 'logged-out');
  },
};
