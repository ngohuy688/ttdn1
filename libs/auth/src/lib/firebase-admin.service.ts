import { existsSync, readFileSync } from 'node:fs';
import { Injectable, Logger } from '@nestjs/common';
import {
  applicationDefault,
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

function normalizePrivateKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^"(.*)"$|^'(.*)'$/s, '$1$2');
  return trimmed.replace(/\\n/g, '\n');
}

@Injectable()
export class FirebaseAdminService {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private app: App | null = null;

  private getAppInstance(): App {
    if (this.app) {
      return this.app;
    }
    if (getApps().length > 0) {
      this.app = getApp();
      return this.app;
    }

    const projectId = process.env['FIREBASE_PROJECT_ID']?.trim();
    const clientEmail = process.env['FIREBASE_CLIENT_EMAIL']?.trim();
    const privateKey = normalizePrivateKey(process.env['FIREBASE_PRIVATE_KEY']);

    if (projectId && clientEmail && privateKey) {
      this.app = initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
      });
      this.logger.log('Firebase Admin initialized from environment credentials.');
      return this.app;
    }

    const credPath = process.env['GOOGLE_APPLICATION_CREDENTIALS']?.trim();
    if (credPath && existsSync(credPath)) {
      const raw = JSON.parse(readFileSync(credPath, 'utf-8')) as ServiceAccount;
      this.app = initializeApp({ credential: cert(raw) });
      this.logger.log('Firebase Admin initialized from service account JSON.');
      return this.app;
    }

    this.logger.warn(
      'Initializing Firebase Admin with Application Default Credentials.',
    );
    this.app = initializeApp({
      credential: applicationDefault(),
      ...(projectId ? { projectId } : {}),
    });
    return this.app;
  }

  verifyIdToken(idToken: string, checkRevoked = true): Promise<DecodedIdToken> {
    return getAuth(this.getAppInstance()).verifyIdToken(idToken, checkRevoked);
  }

  revokeRefreshTokens(uid: string): Promise<void> {
    return getAuth(this.getAppInstance()).revokeRefreshTokens(uid);
  }
}
