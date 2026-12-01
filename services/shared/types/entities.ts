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

export interface StoryRecord extends Story {
  source: StorySource;
  sourceKey: string;
  acceptanceCriteria: string;
  description: string;
  userStory: string;
  businessOutcome: string;
  priority: string;
  targetRelease: string;
  owner: string;
  createdAt: string;
  createdBy: string;
}

export interface Stage {
  id: string;
  storyId: string;
  name: string;
  status: StageStatus;
  description: string;
  sequence: number;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  attempt: number;
}

export interface Artifact {
  id: string;
  storyId: string;
  stageId: string;
  name: string;
  stage: string;
  status: StageStatus;
  updated: string;
  owner: string;
  verification: string;
  content?: string;
  contentType?: string;
  blobName?: string;
}

export interface AuditEvent {
  id: string;
  eventType: AuditEventType;
  storyId: string;
  actor: string;
  actorId: string;
  reason: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface StoryDetail {
  story: StoryRecord;
  stages: Stage[];
  artifacts: Artifact[];
  audit: AuditEvent[];
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: 'reviewer' | 'admin';
}

export interface UserRecord extends CurrentUser {
  passwordHash: string;
  createdAt: string;
}

export interface CreateStoryRequest {
  title: string;
  source: StorySource;
  sourceKey: string;
  acceptanceCriteria: string;
}

export interface StageActionRequest {
  reason: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateAccountRequest extends LoginRequest {
  name: string;
}

export interface AuthResponse {
  user: CurrentUser;
  token?: string;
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
  services: {
    database: 'healthy' | 'unhealthy';
    storage: 'healthy' | 'unhealthy';
    jira: 'configured' | 'not-configured';
  };
}

export interface ListStoriesResponse {
  stories: Story[];
}

export interface GetStoryResponse {
  story: StoryRecord;
  stages: Stage[];
  artifacts: Artifact[];
  audit: AuditEvent[];
}

export interface ListAuditResponse {
  events: AuditEvent[];
}

export interface ArtifactMetadataResponse {
  artifact: Artifact;
  downloadUrl?: string;
}
