export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new AppError(400, 'BAD_REQUEST', m, d);
export const unauthorized = (m = 'Sign in required') => new AppError(401, 'UNAUTHORIZED', m);
export const forbidden = (m = 'You do not have permission') => new AppError(403, 'FORBIDDEN', m);
export const notFound = (what = 'Record') => new AppError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (m: string) => new AppError(409, 'CONFLICT', m);
export const tooMany = (m = 'Too many requests, try again later') => new AppError(429, 'RATE_LIMITED', m);
