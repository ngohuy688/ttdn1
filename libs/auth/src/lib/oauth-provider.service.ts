import {
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

export interface OAuthTokenExchangeResult {
  accessToken: string;
  idToken: string;
  tokenType: string;
  expiresIn?: number;
}

export interface OAuthUserProfile {
  provider: string;
  providerId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

interface ProviderTokenResponse {
  access_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface ProviderTokenInfoResponse {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: string | number;
  email?: string;
  email_verified?: string | boolean;
  error_description?: string;
}

interface ProviderUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

@Injectable()
export class OAuthProviderService {
  private readonly logger = new Logger(OAuthProviderService.name);

  private getConfig() {
    const frontendOrigin = (
      process.env['FRONTEND_URL'] || 'http://localhost:3000'
    )
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');

    return {
      provider: (process.env['OAUTH_PROVIDER'] || 'google').trim(),
      clientId: (process.env['OAUTH_CLIENT_ID'] || '').trim(),
      clientSecret: (process.env['OAUTH_CLIENT_SECRET'] || '').trim(),
      redirectUri: (
        process.env['OAUTH_REDIRECT_URI'] ||
        'http://localhost:3001/api/oauth/callback'
      ).trim(),
      tokenUrl: (
        process.env['OAUTH_TOKEN_URL'] ||
        'https://oauth2.googleapis.com/token'
      ).trim(),
      userInfoUrl: (
        process.env['OAUTH_USERINFO_URL'] ||
        'https://openidconnect.googleapis.com/v1/userinfo'
      ).trim(),
      tokenInfoUrl: (
        process.env['OAUTH_TOKENINFO_URL'] ||
        'https://oauth2.googleapis.com/tokeninfo'
      ).trim(),
      allowedIssuers: (
        process.env['OAUTH_ALLOWED_ISSUERS'] ||
        'https://accounts.google.com,accounts.google.com'
      )
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      frontendOrigin,
    };
  }

  /**
   * Steps 3 & 4: Server-to-server exchange of Authorization Code for access_token & id_token.
   */
  async exchangeCodeForTokens(code: string): Promise<OAuthTokenExchangeResult> {
    const cfg = this.getConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      throw new InternalServerErrorException(
        'OAuth provider is not configured on the server',
      );
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
    });

    const response = await this.safeFetch(cfg.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const data = (await response
      .json()
      .catch(() => null)) as ProviderTokenResponse | null;

    if (!response.ok || !data?.access_token || !data?.id_token) {
      this.logger.warn(
        `OAuth code exchange failed: ${data?.error || response.status}`,
      );
      throw new UnauthorizedException('Failed to exchange authorization code');
    }

    return {
      accessToken: data.access_token,
      idToken: data.id_token,
      tokenType: data.token_type || 'Bearer',
      expiresIn: data.expires_in,
    };
  }

  /**
   * Steps 7 & 8: Validate OAuth id_token + access_token with OAuth Server and fetch user info.
   */
  async verifyTokensAndFetchUserInfo(
    accessToken: string,
    idToken: string,
  ): Promise<OAuthUserProfile> {
    const cfg = this.getConfig();
    if (!accessToken.trim() || !idToken.trim()) {
      throw new UnauthorizedException('Missing OAuth tokens');
    }

    const [tokenInfoRes, userInfoRes] = await Promise.all([
      this.safeFetch(
        `${cfg.tokenInfoUrl}?id_token=${encodeURIComponent(idToken)}`,
        { method: 'GET' },
      ),
      this.safeFetch(cfg.userInfoUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    ]);

    const tokenInfo = (await tokenInfoRes
      .json()
      .catch(() => null)) as ProviderTokenInfoResponse | null;
    const userInfo = (await userInfoRes
      .json()
      .catch(() => null)) as ProviderUserInfoResponse | null;

    if (!tokenInfoRes.ok || !tokenInfo?.sub) {
      throw new UnauthorizedException('Invalid or expired OAuth id_token');
    }
    if (cfg.clientId && tokenInfo.aud !== cfg.clientId) {
      throw new UnauthorizedException('OAuth id_token audience mismatch');
    }
    if (
      tokenInfo.iss &&
      cfg.allowedIssuers.length > 0 &&
      !cfg.allowedIssuers.includes(tokenInfo.iss)
    ) {
      throw new UnauthorizedException('Untrusted OAuth token issuer');
    }
    if (tokenInfo.exp && Number(tokenInfo.exp) * 1000 <= Date.now()) {
      throw new UnauthorizedException('OAuth id_token expired');
    }

    if (!userInfoRes.ok || !userInfo?.sub || !userInfo?.email) {
      throw new UnauthorizedException('Invalid or expired OAuth access_token');
    }
    if (userInfo.sub !== tokenInfo.sub) {
      throw new UnauthorizedException('OAuth token subject mismatch');
    }
    if (
      userInfo.email_verified === false ||
      tokenInfo.email_verified === 'false' ||
      tokenInfo.email_verified === false
    ) {
      throw new UnauthorizedException('OAuth email address is not verified');
    }

    return {
      provider: cfg.provider,
      providerId: userInfo.sub,
      email: userInfo.email,
      displayName: userInfo.name ?? null,
      avatarUrl: userInfo.picture ?? null,
    };
  }

  /**
   * Step 5: Redirect URL back to FE carrying tokens in the URL hash fragment
   * (never sent in HTTP headers/server logs; FE reads and strips immediately).
   */
  buildFrontendCallbackRedirect(params: {
    accessToken: string;
    idToken: string;
    state?: string;
  }): string {
    const { frontendOrigin } = this.getConfig();
    const fragment = new URLSearchParams({
      access_token: params.accessToken,
      id_token: params.idToken,
    });
    if (params.state) {
      fragment.set('state', params.state);
    }
    return `${frontendOrigin}/auth/callback#${fragment.toString()}`;
  }

  buildFrontendErrorRedirect(errorCode: string): string {
    const { frontendOrigin } = this.getConfig();
    const query = new URLSearchParams({ error: errorCode });
    return `${frontendOrigin}/login?${query.toString()}`;
  }

  private async safeFetch(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, init);
    } catch (error) {
      this.logger.error(
        `OAuth provider request failed: ${error instanceof Error ? error.message : 'network error'}`,
      );
      throw new UnauthorizedException('Unable to reach OAuth provider');
    }
  }
}
