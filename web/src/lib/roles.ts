import type { MeResponse, User } from '../types/api';

type UserLike = Pick<User, 'role'> & Partial<Pick<MeResponse, 'memberships'>>;

/** True when the signed-in account can access the Admin & Moderation Console. */
export function isModOrAdmin(user: UserLike | null | undefined): boolean {
  return user?.role === 'ADMIN' || user?.role === 'MODERATOR';
}

/** True when the signed-in account is a registered merchant or active staff member. */
export function isSellerUser(user: UserLike | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'MERCHANT') return true;
  return Boolean(user.memberships?.some((m) => m.status === 'ACTIVE'));
}

/** Default landing route after sign-in based on the user's primary role. */
export function defaultHomeForUser(user: UserLike | null | undefined): string {
  if (isModOrAdmin(user)) return '/admin';
  if (isSellerUser(user)) return '/merchant';
  return '/';
}

/** Resolves an internal post-login destination, rejecting unsafe external or auth-loop URLs. */
export function resolvePostAuthPath(redirectParam: string | null | undefined, user: UserLike | null | undefined): string {
  if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//') && !redirectParam.startsWith('/auth')) {
    return redirectParam;
  }
  return defaultHomeForUser(user);
}
