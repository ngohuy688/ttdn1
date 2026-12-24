import { Controller, Get, Logger, Query, Res } from '@nestjs/common';
import {
  ApiFoundResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { OAuthProviderService } from '@my-org/auth';

/**
 * Callback API (Steps 2, 3, 4, 5):
 * Receives Authorization Code from OAuth Server, exchanges it server-to-server
 * for access_token + id_token, and redirects back to FE with tokens in URL hash.
 */
@ApiTags('OAuth Callback')
@Controller('oauth')
export class OAuthCallbackController {
  private readonly logger = new Logger(OAuthCallbackController.name);

  constructor(private readonly oauthProvider: OAuthProviderService) {}

  @Get('callback')
  @ApiOperation({
    summary:
      'OAuth 2.0 Callback API: exchange authorization code and redirect to frontend',
  })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'error', required: false })
  @ApiFoundResponse({
    description: 'Redirects to FE /auth/callback#access_token=...&id_token=...',
  })
  async handleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') oauthError: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');

    if (oauthError) {
      this.logger.warn(`OAuth callback received error: ${oauthError}`);
      res.redirect(302, this.oauthProvider.buildFrontendErrorRedirect(oauthError));
      return;
    }

    if (!code) {
      res.redirect(
        302,
        this.oauthProvider.buildFrontendErrorRedirect('missing_code'),
      );
      return;
    }

    try {
      // Steps 3 & 4: Server-to-server code -> (access_token, id_token)
      const { accessToken, idToken } =
        await this.oauthProvider.exchangeCodeForTokens(code);

      // Step 5: Redirect to FE with tokens in hash fragment (never sent to servers)
      const redirectUrl = this.oauthProvider.buildFrontendCallbackRedirect({
        accessToken,
        idToken,
        state,
      });
      res.redirect(302, redirectUrl);
    } catch (error) {
      this.logger.warn(
        `OAuth callback exchange failed: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      res.redirect(
        302,
        this.oauthProvider.buildFrontendErrorRedirect('code_exchange_failed'),
      );
    }
  }
}
