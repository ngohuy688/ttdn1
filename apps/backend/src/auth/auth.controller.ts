import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ActiveUserGuard,
  CurrentUser,
  JwtAuthGuard,
  JwtUser,
  type AccessTokenPayload,
} from '@my-org/auth';
import type { DbUser } from '@my-org/database';
import type {
  AuthLoginResponse,
  AuthUser,
  RefreshTokenResponse,
} from '@my-org/shared-types';
import {
  AuthLoginResponseDto,
  RefreshTokenResponseDto,
  UserResponseDto,
} from '../users/dto/user-response.dto';
import { AuthService } from './auth.service';
import { LogoutDto, OAuthLoginDto, RefreshTokenDto } from './dto/auth.dto';

/**
 * Auth API (Steps 6-11 + token refresh + profile + logout):
 * Validates third-party OAuth tokens, syncs user with DB, and issues internal JWT tokens.
 */
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('oauth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Verify OAuth access_token & id_token, sync user in DB, and issue internal JWT pair',
  })
  @ApiOkResponse({ type: AuthLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired OAuth tokens' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  loginWithOAuth(@Body() dto: OAuthLoginDto): Promise<AuthLoginResponse> {
    return this.authService.loginWithOAuth(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a fresh JWT pair' })
  @ApiOkResponse({ type: RefreshTokenResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid, expired, or revoked refresh token' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  refresh(@Body() dto: RefreshTokenDto): Promise<RefreshTokenResponse> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  me(@CurrentUser() user: DbUser): AuthUser {
    return this.authService.getProfile(user);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revoke internal refresh token(s) and log out' })
  @ApiOkResponse({ description: 'Logged out successfully' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  logout(
    @JwtUser() jwtUser: AccessTokenPayload,
    @Body() dto: LogoutDto,
  ): Promise<{ message: string }> {
    return this.authService.logout(jwtUser.sub, dto?.refreshToken);
  }
}
