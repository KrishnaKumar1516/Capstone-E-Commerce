import type { ApiClient } from './types';
import { HttpApiClient } from './httpClient';
import { mockClient } from './mockClient';

export const api: ApiClient =
  import.meta.env.VITE_API_MODE === 'live' ? new HttpApiClient() : mockClient;
export type { ApiClient } from './types';
