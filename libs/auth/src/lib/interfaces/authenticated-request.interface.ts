import type { Request } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { DbUser } from '@my-org/database';

export interface AuthenticatedRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}
