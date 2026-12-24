import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JwtTokenService } from '../jwt-token.service';
import { JwtAuthGuard } from './jwt-auth.guard';

function createContext(authHeader?: string): {
  context: ExecutionContext;
  request: { headers: { authorization?: string }; jwtUser?: unknown };
} {
  const request: { headers: { authorization?: string }; jwtUser?: unknown } = {
    headers: authHeader ? { authorization: authHeader } : {},
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('JwtAuthGuard & JwtTokenService', () => {
  const originalAccessSecret = process.env['JWT_ACCESS_SECRET'];
  const originalRefreshSecret = process.env['JWT_REFRESH_SECRET'];

  beforeEach(() => {
    process.env['JWT_ACCESS_SECRET'] = 'test-access-secret-key-32-chars-min';
    process.env['JWT_REFRESH_SECRET'] = 'test-refresh-secret-key-32-chars-min';
  });

  afterEach(() => {
    process.env['JWT_ACCESS_SECRET'] = originalAccessSecret;
    process.env['JWT_REFRESH_SECRET'] = originalRefreshSecret;
  });

  it('rejects requests without Bearer header with 401', () => {
    const guard = new JwtAuthGuard(new JwtTokenService());
    const { context } = createContext();
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('accepts a valid internal access token and attaches jwtUser', () => {
    const jwtService = new JwtTokenService();
    const { tokens } = jwtService.issueTokenPair({
      id: 'usr_1',
      email: 'demo@example.com',
      role: 'USER',
    });

    const guard = new JwtAuthGuard(jwtService);
    const { context, request } = createContext(`Bearer ${tokens.accessToken}`);

    expect(guard.canActivate(context)).toBe(true);
    expect(request.jwtUser).toMatchObject({
      sub: 'usr_1',
      email: 'demo@example.com',
      role: 'USER',
      type: 'access',
    });
  });

  it('rejects a refresh token used in place of an access token', () => {
    const jwtService = new JwtTokenService();
    const { tokens } = jwtService.issueTokenPair({
      id: 'usr_1',
      email: 'demo@example.com',
      role: 'USER',
    });

    const guard = new JwtAuthGuard(jwtService);
    const { context } = createContext(`Bearer ${tokens.refreshToken}`);

    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });
});
