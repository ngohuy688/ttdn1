import { describe, expect, it, vi } from 'vitest';
import { OAuthCallbackController } from './oauth-callback.controller';

function createMockResponse() {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader: vi.fn((key: string, value: string) => {
      headers[key] = value;
    }),
    redirect: vi.fn(),
  };
}

describe('OAuthCallbackController (Steps 2-5)', () => {
  it('exchanges auth code and redirects to FE hash callback with no-store headers', async () => {
    const oauthProvider = {
      exchangeCodeForTokens: vi.fn().mockResolvedValue({
        accessToken: 'provider_access',
        idToken: 'provider_id',
        tokenType: 'Bearer',
      }),
      buildFrontendCallbackRedirect: vi
        .fn()
        .mockReturnValue(
          'http://localhost:3000/auth/callback#access_token=provider_access&id_token=provider_id&state=st_1',
        ),
      buildFrontendErrorRedirect: vi.fn(),
    };

    const controller = new OAuthCallbackController(oauthProvider as never);
    const res = createMockResponse();

    await controller.handleCallback('auth_code_123', 'st_1', undefined, res as never);

    expect(oauthProvider.exchangeCodeForTokens).toHaveBeenCalledWith('auth_code_123');
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(res.headers['Referrer-Policy']).toBe('no-referrer');
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'http://localhost:3000/auth/callback#access_token=provider_access&id_token=provider_id&state=st_1',
    );
  });

  it('redirects to FE login error page when code is missing', async () => {
    const oauthProvider = {
      exchangeCodeForTokens: vi.fn(),
      buildFrontendCallbackRedirect: vi.fn(),
      buildFrontendErrorRedirect: vi
        .fn()
        .mockReturnValue('http://localhost:3000/login?error=missing_code'),
    };

    const controller = new OAuthCallbackController(oauthProvider as never);
    const res = createMockResponse();

    await controller.handleCallback(undefined, undefined, undefined, res as never);

    expect(oauthProvider.exchangeCodeForTokens).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'http://localhost:3000/login?error=missing_code',
    );
  });
});
