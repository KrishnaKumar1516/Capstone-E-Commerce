import type {
  ApiClient,
  Artifact,
  AuditFilters,
  AuditEvent,
  CreateAccountInput,
  CreateStoryInput,
  CreateStoryResponse,
  CurrentUser,
  HealthResponse,
  LoginInput,
  RetryStageResponse,
  StageActionInput,
  StageActionResponse,
  Story,
  StoryDetail,
} from './types';

const tokenStorageKey = 'northstar-api-token';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');

class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

interface ApiErrorBody {
  error?: { message?: string };
}

interface AuthResponse {
  user: CurrentUser;
  token: string;
}

interface CurrentUserResponse {
  user: CurrentUser;
}

interface StoriesResponse {
  stories: Story[];
}

interface AuditEventsResponse {
  events: AuditEvent[];
}

export class HttpApiClient implements ApiClient {
  private async response(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
    const token = window.localStorage.getItem(tokenStorageKey);
    if (token) headers.set('authorization', `Bearer ${token}`);

    let response: Response;
    try {
      response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
    } catch {
      throw new Error('Unable to reach the SDLC API. Check the API URL and server status.');
    }

    if (!response.ok) {
      let message = `Request failed (HTTP ${response.status}).`;
      try {
        const body = (await response.json()) as ApiErrorBody;
        if (body.error?.message) message = body.error.message;
      } catch {
        // Keep the HTTP status message when the server does not return JSON.
      }
      throw new ApiRequestError(message, response.status);
    }
    return response;
  }

  private async json<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await this.response(path, init);
    return (await response.json()) as T;
  }

  async health(): Promise<HealthResponse> {
    return this.json('/health');
  }

  async createStory(input: CreateStoryInput): Promise<CreateStoryResponse> {
    return this.json('/stories', { method: 'POST', body: JSON.stringify(input) });
  }

  async listStories(): Promise<Story[]> {
    const response = await this.json<StoriesResponse>('/stories');
    return response.stories;
  }

  async getStory(storyId: string): Promise<StoryDetail> {
    return this.json(`/stories/${encodeURIComponent(storyId)}`);
  }

  async approveStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<StageActionResponse> {
    return this.json(
      `/stories/${encodeURIComponent(storyId)}/stages/${encodeURIComponent(stageId)}/approve`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  async rejectStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<StageActionResponse> {
    return this.json(
      `/stories/${encodeURIComponent(storyId)}/stages/${encodeURIComponent(stageId)}/reject`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  async retryStage(
    storyId: string,
    stageId: string,
    input: StageActionInput,
  ): Promise<RetryStageResponse> {
    return this.json(
      `/stories/${encodeURIComponent(storyId)}/stages/${encodeURIComponent(stageId)}/retry`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  }

  async getArtifact(storyId: string, artifactId: string): Promise<Artifact> {
    const detail = await this.getStory(storyId);
    const artifact = detail.artifacts.find((candidate) => candidate.id === artifactId);
    if (!artifact) throw new Error(`Artifact ${artifactId} was not found.`);
    const response = await this.response(
      `/stories/${encodeURIComponent(storyId)}/artifacts/${encodeURIComponent(artifactId)}`,
    );
    const objectUrl = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = artifact.name;
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    return artifact;
  }

  async listAuditEvents(filters?: AuditFilters): Promise<AuditEvent[]> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters ?? {})) {
      if (value) query.set(key, value);
    }
    const suffix = query.size ? `?${query.toString()}` : '';
    const response = await this.json<AuditEventsResponse>(`/audit${suffix}`);
    return response.events;
  }

  async login(input: LoginInput): Promise<CurrentUser> {
    const response = await this.json<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    window.localStorage.setItem(tokenStorageKey, response.token);
    return response.user;
  }

  async createAccount(input: CreateAccountInput): Promise<CurrentUser> {
    const response = await this.json<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    window.localStorage.setItem(tokenStorageKey, response.token);
    return response.user;
  }

  async getCurrentUser(): Promise<CurrentUser | null> {
    if (!window.localStorage.getItem(tokenStorageKey)) return null;
    try {
      const response = await this.json<CurrentUserResponse>('/auth/me');
      return response.user;
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        window.localStorage.removeItem(tokenStorageKey);
        return null;
      }
      throw error;
    }
  }

  async logout(): Promise<void> {
    window.localStorage.removeItem(tokenStorageKey);
  }
}
