import {
  createHmac,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import type { HttpRequest } from '@azure/functions';
import type {
  CurrentUser,
  CreateAccountRequest,
  LoginRequest,
  UserRecord,
} from '../../../shared/types/entities';
import { UnauthorizedError, ConflictError } from '../errors/errorTypes';
import { loadConfig, type AppConfig } from './config';
import type { IDatabaseService } from './interfaces/IDatabaseService';
import type { IAuthService } from './interfaces/IAuthService';

const scrypt = promisify(scryptCallback);
type JwtClaims = { sub: string; iss: string; aud: string; iat: number; exp: number };

function publicUser(user: UserRecord): CurrentUser {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export class JwtAuthService implements IAuthService {
  private readonly secret: Buffer;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly ttlSeconds: number;

  constructor(
    private readonly database: IDatabaseService,
    config: AppConfig = loadConfig(),
  ) {
    if (!config.jwtSigningSecret)
      throw new Error('Missing required environment variable: JWT_SIGNING_SECRET');
    this.secret = Buffer.from(config.jwtSigningSecret, 'utf8');
    if (this.secret.byteLength < 32)
      throw new Error('JWT_SIGNING_SECRET must contain at least 32 bytes');
    this.issuer = config.jwtIssuer;
    this.audience = config.jwtAudience;
    this.ttlSeconds = config.jwtTtlSeconds;
    if (!this.issuer.trim() || !this.audience.trim()) {
      throw new Error('JWT_ISSUER and JWT_AUDIENCE must be configured');
    }
    if (!Number.isInteger(this.ttlSeconds) || this.ttlSeconds < 60 || this.ttlSeconds > 86400) {
      throw new Error('JWT_TTL_SECONDS must be an integer between 60 and 86400');
    }
  }

  async createAccount(input: CreateAccountRequest): Promise<CurrentUser> {
    const email = input.email.trim().toLowerCase();
    if (await this.database.findOne<UserRecord>('users', { email })) {
      throw new ConflictError('An account with this email already exists');
    }
    const salt = randomBytes(16);
    const hash = (await scrypt(input.password, salt, 64)) as Buffer;
    const user = await this.database.create<UserRecord>('users', {
      id: randomUUID(),
      name: input.name.trim(),
      email,
      role: 'reviewer',
      passwordHash: `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`,
      createdAt: new Date().toISOString(),
    });
    return publicUser(user);
  }

  async login(input: LoginRequest): Promise<{ user: CurrentUser; token: string }> {
    const user = await this.database.findOne<UserRecord>('users', {
      email: input.email.trim().toLowerCase(),
    });
    const [scheme, saltText, hashText] = user?.passwordHash.split('$') ?? [];
    if (!user || scheme !== 'scrypt' || !saltText || !hashText) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const expected = Buffer.from(hashText, 'base64url');
    const salt = Buffer.from(saltText, 'base64url');
    if (expected.length !== 64 || salt.length !== 16) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const actual = (await scrypt(input.password, salt, expected.length)) as Buffer;
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const now = Math.floor(Date.now() / 1000);
    const header = encode({ alg: 'HS256', typ: 'JWT' });
    const payload = encode({
      sub: user.id,
      iss: this.issuer,
      aud: this.audience,
      iat: now,
      exp: now + this.ttlSeconds,
    } satisfies JwtClaims);
    const unsigned = `${header}.${payload}`;
    const signature = createHmac('sha256', this.secret).update(unsigned).digest('base64url');
    return { user: publicUser(user), token: `${unsigned}.${signature}` };
  }

  async authenticate(request: HttpRequest): Promise<CurrentUser> {
    const authorization = request.headers.get('authorization');
    const match = authorization?.match(/^Bearer ([A-Za-z0-9._~-]+)$/);
    if (!match || match[1].length > 8192) throw new UnauthorizedError();
    const [headerPart, payloadPart, signaturePart, extra] = match[1].split('.');
    if (!headerPart || !payloadPart || !signaturePart || extra !== undefined)
      throw new UnauthorizedError('Invalid access token');
    let header: { alg?: string };
    let claims: JwtClaims;
    try {
      header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8')) as {
        alg?: string;
      };
      claims = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as JwtClaims;
    } catch {
      throw new UnauthorizedError('Invalid access token');
    }
    if (header.alg !== 'HS256') throw new UnauthorizedError('Invalid access token');
    const expected = createHmac('sha256', this.secret)
      .update(`${headerPart}.${payloadPart}`)
      .digest();
    let supplied: Buffer;
    try {
      supplied = Buffer.from(signaturePart, 'base64url');
    } catch {
      throw new UnauthorizedError('Invalid access token');
    }
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      throw new UnauthorizedError('Invalid access token');
    }
    const now = Math.floor(Date.now() / 1000);
    if (
      !claims.sub ||
      claims.iss !== this.issuer ||
      claims.aud !== this.audience ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= now
    ) {
      throw new UnauthorizedError('Access token is expired or invalid');
    }
    const user = await this.database.findById<UserRecord>('users', claims.sub);
    if (!user) throw new UnauthorizedError('Access token is no longer valid');
    return publicUser(user);
  }

  getCurrentUser(request: HttpRequest): Promise<CurrentUser> {
    return this.authenticate(request);
  }
}
