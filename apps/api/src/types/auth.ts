import type { UserRole, VerificationStatus } from '@dukaanlink/shared';

export type { UserRole, VerificationStatus };

export interface AuthTokenPayload {
  sub: string;
  sid: string;
  role: UserRole;
  email: string;
  marketCode: string;
}
