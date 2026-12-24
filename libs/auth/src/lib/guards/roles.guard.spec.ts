import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { RolesGuard } from './roles.guard';

function createContext(role?: string): ExecutionContext {
  const request = role ? { dbUser: { role } } : {};
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows access when no roles metadata is set', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(undefined) };
    const guard = new RolesGuard(reflector as never);
    expect(guard.canActivate(createContext('USER'))).toBe(true);
  });

  it('denies access with 403 when user role is insufficient', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['ADMIN']) };
    const guard = new RolesGuard(reflector as never);
    expect(() => guard.canActivate(createContext('USER'))).toThrow(
      ForbiddenException,
    );
  });

  it('allows access when user role matches', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['ADMIN']) };
    const guard = new RolesGuard(reflector as never);
    expect(guard.canActivate(createContext('ADMIN'))).toBe(true);
  });
});
