import type {
  ArtifactMetadataResponse,
  AuthResponse,
  CreateAccountRequest,
  CreateStoryRequest,
  CreateStoryResponse,
  GetStoryResponse,
  HealthResponse,
  ListAuditResponse,
  ListStoriesResponse,
  LoginRequest,
  RetryStageResponse,
  StageActionRequest,
  StageActionResponse,
} from './entities';

export interface ApiRouteContracts {
  health: { method: 'GET'; path: '/api/health'; response: HealthResponse };
  createStory: {
    method: 'POST';
    path: '/api/stories';
    request: CreateStoryRequest;
    response: CreateStoryResponse;
  };
  listStories: { method: 'GET'; path: '/api/stories'; response: ListStoriesResponse };
  getStory: {
    method: 'GET';
    path: '/api/stories/{storyId}';
    response: GetStoryResponse;
  };
  approveStage: {
    method: 'POST';
    path: '/api/stories/{storyId}/stages/{stageId}/approve';
    request: StageActionRequest;
    response: StageActionResponse;
  };
  rejectStage: {
    method: 'POST';
    path: '/api/stories/{storyId}/stages/{stageId}/reject';
    request: StageActionRequest;
    response: StageActionResponse;
  };
  retryStage: {
    method: 'POST';
    path: '/api/stories/{storyId}/stages/{stageId}/retry';
    request: StageActionRequest;
    response: RetryStageResponse;
  };
  getArtifact: {
    method: 'GET';
    path: '/api/stories/{storyId}/artifacts/{artifactId}';
    response: ArtifactMetadataResponse | Blob;
  };
  listAudit: {
    method: 'GET';
    path: '/api/audit';
    response: ListAuditResponse;
  };
  register: {
    method: 'POST';
    path: '/api/auth/register';
    request: CreateAccountRequest;
    response: AuthResponse;
  };
  login: {
    method: 'POST';
    path: '/api/auth/login';
    request: LoginRequest;
    response: AuthResponse;
  };
  currentUser: {
    method: 'GET';
    path: '/api/auth/me';
    response: AuthResponse;
  };
}
