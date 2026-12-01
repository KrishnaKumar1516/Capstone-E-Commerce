import { afterEach, describe, expect, it } from 'vitest';
import { JwtAuthService } from '../../src/services/auth';
import { MockDatabaseService } from '../mocks/mockDatabase';

describe('JWT authentication service', () => {
  const previous = process.env.JWT_SIGNING_SECRET;
  afterEach(() => {
    if (previous === undefined) delete process.env.JWT_SIGNING_SECRET;
    else process.env.JWT_SIGNING_SECRET = previous;
  });

  it('stores a salted password hash and validates signed access tokens', async () => {
    process.env.JWT_SIGNING_SECRET = 'test-secret-with-more-than-thirty-two-bytes';
    const database = new MockDatabaseService();
    const service = new JwtAuthService(database);
    const user = await service.createAccount({
      name: 'Taylor Reviewer',
      email: 'Taylor@example.test',
      password: 'a-strong-password-123',
    });
    const stored = await database.findById<{ passwordHash: string }>('users', user.id);
    expect(stored?.passwordHash).toMatch(/^scrypt\$/);
    expect(stored?.passwordHash).not.toContain('a-strong-password-123');
    const session = await service.login({ email: user.email, password: 'a-strong-password-123' });
    const request = {
      headers: new Headers({ authorization: `Bearer ${session.token}` }),
    } as never;
    expect(await service.authenticate(request)).toMatchObject({ id: user.id, email: user.email });
    const [header, payload, signature] = session.token.split('.');
    const alteredSignature = `${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;
    const tampered = {
      headers: new Headers({ authorization: `Bearer ${header}.${payload}.${alteredSignature}` }),
    } as never;
    await expect(service.authenticate(tampered)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('refuses short signing secrets', () => {
    process.env.JWT_SIGNING_SECRET = 'too-short';
    expect(() => new JwtAuthService(new MockDatabaseService())).toThrow(/at least 32 bytes/);
  });
});
