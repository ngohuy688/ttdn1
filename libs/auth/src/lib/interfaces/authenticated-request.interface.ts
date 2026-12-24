import type { Request } from 'express';
import type { DbUser } from '@my-org/database';
import type { AccessTokenPayload } from '../jwt-token.service';

export interface AuthenticatedRequest extends Request {
  jwtUser?: AccessTokenPayload;
  dbUser?: DbUser;
}
