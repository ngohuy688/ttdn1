import {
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
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  ActiveUserGuard,
  CurrentUser,
  FirebaseAuthGuard,
  FirebaseUser,
} from '@my-org/auth';
import type { DbUser } from '@my-org/database';
import type { AuthLoginResponse, AuthUser } from '@my-org/shared-types';
import {
  AuthLoginResponseDto,
  UserResponseDto,
} from '../users/dto/user-response.dto';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FirebaseAuthGuard)
  @ApiOperation({ summary: 'Verify Firebase ID token and sync user to DB' })
  @ApiOkResponse({ type: AuthLoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing, expired, or invalid token' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  login(
    @FirebaseUser() firebaseUser: DecodedIdToken,
  ): Promise<AuthLoginResponse> {
    return this.authService.login(firebaseUser);
  }

  @Get('me')
  @UseGuards(FirebaseAuthGuard, ActiveUserGuard)
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Account is disabled' })
  me(@CurrentUser() user: DbUser): AuthUser {
    return this.authService.getProfile(user);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(FirebaseAuthGuard)
  @ApiOperation({ summary: 'Revoke Firebase refresh tokens for current user' })
  @ApiOkResponse({ description: 'Logged out successfully' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  logout(
    @FirebaseUser() firebaseUser: DecodedIdToken,
  ): Promise<{ message: string }> {
    return this.authService.logout(firebaseUser.uid);
  }
}
