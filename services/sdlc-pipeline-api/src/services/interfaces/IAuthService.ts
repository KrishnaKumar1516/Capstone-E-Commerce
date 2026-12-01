import type {
  CreateAccountRequest,
  CurrentUser,
  LoginRequest,
} from '../../../../shared/types/entities';
import type { HttpRequest } from '@azure/functions';

export interface IAuthService {
  createAccount(input: CreateAccountRequest): Promise<CurrentUser>;
  login(input: LoginRequest): Promise<{ user: CurrentUser; token: string }>;
  authenticate(request: HttpRequest): Promise<CurrentUser>;
  getCurrentUser(request: HttpRequest): Promise<CurrentUser>;
}
