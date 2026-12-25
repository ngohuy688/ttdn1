import { Global, Module } from '@nestjs/common';
import { FirebaseAdminService } from './firebase-admin.service';
import { ActiveUserGuard } from './guards/active-user.guard';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard';
import { RolesGuard } from './guards/roles.guard';

@Global()
@Module({
  providers: [
    FirebaseAdminService,
    FirebaseAuthGuard,
    ActiveUserGuard,
    RolesGuard,
  ],
  exports: [
    FirebaseAdminService,
    FirebaseAuthGuard,
    ActiveUserGuard,
    RolesGuard,
  ],
})
export class AuthModule {}
