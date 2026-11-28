import type { Request } from 'express';
import { z } from 'zod';
import { badRequest } from './errors';

export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    throw badRequest(
      'Invalid input',
      result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}

export const idParam = (req: Request, name = 'id'): string => parse(z.uuid(), req.params[name]);

export const pageShape = {
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const pageSchema = z.object(pageShape);

export const cursorArgs = (p: { cursor?: string; limit: number }) => ({
  take: p.limit + 1,
  ...(p.cursor ? { cursor: { id: p.cursor }, skip: 1 } : {}),
});

export function pageResult<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  return { data, nextCursor: rows.length > limit ? data[data.length - 1]!.id : null };
}

export const newestFirst = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

export const slugify = (s: string) => {
  const base = s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9ក-៿]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'item';
};
export const uniqueSlug = (s: string) => `${slugify(s)}-${Math.random().toString(36).slice(2, 8)}`;

export const phnomPenhDay = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

export function normalizePhone(input: string): string {
  let p = input.replace(/[\s\-().]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (p.startsWith('0')) p = '+855' + p.slice(1);
  else if (p.startsWith('855')) p = '+' + p;
  return p.replace(/^\+8550/, '+855');
}
export const phoneSchema = z
  .string()
  .max(30)
  .transform(normalizePhone)
  .pipe(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Invalid phone number'));
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(255));
