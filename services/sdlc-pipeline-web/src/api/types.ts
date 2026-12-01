export type StorySource = 'Jira' | 'Azure Boards' | 'Manual entry';
export type StoryStatus = 'In progress' | 'In review' | 'Deployed';
export type StageStatus = 'Approved' | 'Awaiting approval' | 'Locked' | 'Rejected' | 'In progress';
export type AuditEventType =
  | 'Stage approved'
  | 'Artifact rejected'
  | 'Retry started'
  | 'Jira issue linked'
  | 'GitHub branch created';

export interface Story {
  id: string;
  title: string;
  productArea: string;
  currentStage: string;
  progress: number;
  totalStages: number;
  updated: string;
  status: StoryStatus;
}

export interface CreateStoryInput {
  title: string;
  source: StorySource;
  sourceKey: string;
  acceptanceCriteria: string;
}

export interface CreateStoryResponse {
  storyId: string;
  status: StoryStatus;
  currentStage: string;
  jiraIssue?: {
    key: string;
    url: string;
  };
}

export interface Stage {
  id: string;
  name: string;
  status: StageStatus;
  description: string;
}

export interface Artifact {
  id: string;
  name: string;
  stage: string;
  status: StageStatus;
  updated: string;
  owner: string;
  verification: string;
}

export interface AuditEvent {
  id: string;
  eventType: AuditEventType;
  storyId: string;
  actor: string;
  reason: string;
  timestamp: string;
}

export interface StoryDetail {
  story: Story & {
    description: string;
    userStory: string;
    businessOutcome: string;
    priority: string;
    targetRelease: string;
    owner: string;
    source: StorySource;
    sourceKey: string;
  };
  stages: Stage[];
  artifacts: Artifact[];
  audit: AuditEvent[];
}

export interface StageActionInput {
  reason: string;
}

export interface StageActionResponse {
  stage: Stage;
  nextStage: Stage | null;
  auditEvent: AuditEvent;
}

export interface RetryStageResponse {
  stage: Stage;
  attempt: number;
  auditEvent: AuditEvent;
}

export interface AuditFilters {
  storyId?: string;
  from?: string;
  to?: string;
  eventType?: AuditEventType;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: { database: string; storage: string; jira: 'configured' | 'not-configured' };
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateAccountInput extends LoginInput {
  name: string;
}

export interface ApiClient {
  health(): Promise<HealthResponse>;
  createStory(input: CreateStoryInput): Promise<CreateStoryResponse>;
  listStories(): Promise<Story[]>;
  getStory(storyId: string): Promise<StoryDetail>;
  approveStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<StageActionResponse>;
  rejectStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<StageActionResponse>;
  retryStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<RetryStageResponse>;
  getArtifact(storyId: string, artifactId: string): Promise<Artifact>;
  listAuditEvents(filters?: AuditFilters): Promise<AuditEvent[]>;
  login(input: LoginInput): Promise<CurrentUser>;
  createAccount(input: CreateAccountInput): Promise<CurrentUser>;
  getCurrentUser(): Promise<CurrentUser | null>;
  logout(): Promise<void>;
}
