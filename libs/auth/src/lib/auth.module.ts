import { Global, Module } from '@nestjs/common';
import { ActiveUserGuard } from './guards/active-user.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { JwtTokenService } from './jwt-token.service';
import { OAuthProviderService } from './oauth-provider.service';

@Global()
@Module({
  providers: [
    OAuthProviderService,
    JwtTokenService,
    JwtAuthGuard,
    ActiveUserGuard,
    RolesGuard,
  ],
  exports: [
    OAuthProviderService,
    JwtTokenService,
    JwtAuthGuard,
    ActiveUserGuard,
    RolesGuard,
  ],
})
export class AuthModule {}
