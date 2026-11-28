import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const e = toAppError(err);
  if (e.status >= 500) logger.error({ err, path: req.path }, 'request failed');
  res.status(e.status).json({ error: { code: e.code, message: e.message, details: e.details } });
};

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return new AppError(409, 'CONFLICT', 'That record already exists');
    if (err.code === 'P2025') return new AppError(404, 'NOT_FOUND', 'Record not found');
    if (err.code === 'P2003') return new AppError(409, 'CONFLICT', 'A related record is missing or still in use');
  }
  if (err instanceof multer.MulterError) return new AppError(400, 'UPLOAD_ERROR', err.message);
  const anyErr = err as { type?: string; status?: number; message?: string };
  if (anyErr?.type === 'entity.parse.failed') return new AppError(400, 'BAD_JSON', 'Request body is not valid JSON');
  if (anyErr?.type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'Request body is too large');
  // Database CHECK constraints and triggers (SQLSTATE 23514).
  if (/23514|check constraint|does not belong|same room|different product/i.test(String(anyErr?.message))) {
    return new AppError(400, 'RULE_VIOLATION', 'The data breaks a database rule');
  }
  return new AppError(500, 'INTERNAL', 'Something went wrong');
}
