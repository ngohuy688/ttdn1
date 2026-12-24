import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OAuthCallbackController } from './oauth-callback.controller';

@Module({
  controllers: [OAuthCallbackController, AuthController],
  providers: [AuthService],
})
export class AuthFeatureModule {}
