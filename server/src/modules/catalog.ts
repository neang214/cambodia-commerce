import { Router } from 'express';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors';
import { idParam, parse, slugify } from '../lib/http';
import { prisma } from '../lib/prisma';
import { audit } from '../lib/audit';
import { requireAdmin, requireModerator } from '../middleware/auth';

export const catalogRouter = Router();

// Zones
catalogRouter.get('/zones', async (req, res) => {
  const q = parse(z.object({ parentId: z.uuid().optional(), level: z.enum(['PROVINCE', 'DISTRICT', 'COMMUNE']).optional() }), req.query);
  const data = await prisma.zone.findMany({
    where: { isActive: true, parentId: q.parentId, level: q.level ?? (q.parentId ? undefined : 'PROVINCE') },
    orderBy: { nameEn: 'asc' },
  });
  res.json({ data });
});

const zoneSchema = z.object({
  code: z.string().min(1).max(12),
  parentCode: z.string().max(12).nullable().optional(),
  level: z.enum(['PROVINCE', 'DISTRICT', 'COMMUNE']),
  type: z.enum(['CAPITAL', 'PROVINCE', 'KHAN', 'KRONG', 'SROK', 'SANGKAT', 'KHUM']),
  nameKm: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  centerLat: z.number().min(-90).max(90).optional(),
  centerLng: z.number().min(-180).max(180).optional(),
});

/** Bulk import of the official gazetteer. Send parents before children. */
catalogRouter.post('/admin/zones', requireAdmin, async (req, res) => {
  const { zones } = parse(z.object({ zones: z.array(zoneSchema).min(1).max(500) }), req.body);
  for (const { parentCode, ...zone } of zones) {
    const parent = parentCode ? await prisma.zone.findUnique({ where: { code: parentCode } }) : null;
    if (parentCode && !parent) throw badRequest(`Unknown parent code ${parentCode}`);
    const data = { ...zone, parentId: parent?.id ?? null, slug: `${slugify(zone.nameEn)}-${zone.code}` };
    await prisma.zone.upsert({ where: { code: zone.code }, create: data, update: data });
  }
  res.json({ imported: zones.length });
});

// Categories
catalogRouter.get('/categories', async (_req, res) => {
  const rows = await prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }] });
  type Node = (typeof rows)[number] & { children: Node[] };
  const nodes = new Map<string, Node>(rows.map((r) => [r.id, { ...r, children: [] }]));
  const roots: Node[] = [];
  for (const node of nodes.values()) {
    if (!node.parentId) roots.push(node);
    else nodes.get(node.parentId)?.children.push(node); // children of hidden parents stay hidden
  }
  res.json({ data: roots });
});

/** A category's own attributes plus those inherited from its ancestors (nearest wins). */
export async function attributesFor(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw notFound('Category');
  const parts = category.path.split('/');
  const paths = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
  const chain = await prisma.category.findMany({
    where: { path: { in: paths } },
    orderBy: { depth: 'asc' },
    include: { attributes: true },
  });
  const byKey = new Map(chain.flatMap((c) => c.attributes).map((a) => [a.key, a]));
  return [...byKey.values()].sort((a, b) => a.sortOrder - b.sortOrder);
}

catalogRouter.get('/categories/:id/attributes', async (req, res) => {
  res.json({ data: await attributesFor(idParam(req)) });
});

const categoryShape = {
  nameEn: z.string().trim().min(1).max(120),
  nameKm: z.string().trim().min(1).max(120),
  iconUrl: z.url().nullable().optional(),
  sortOrder: z.number().int().optional(),
  requiresAuthenticityCheck: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

catalogRouter.post('/admin/categories', requireAdmin, async (req, res) => {
  const body = parse(z.object({ ...categoryShape, parentId: z.uuid().optional(), slug: z.string().regex(/^[a-z0-9-]{1,80}$/) }), req.body);
  const parent = body.parentId ? await prisma.category.findUnique({ where: { id: body.parentId } }) : null;
  if (body.parentId && !parent) throw notFound('Parent category');
  const row = await prisma.category.create({
    data: { ...body, path: parent ? `${parent.path}/${body.slug}` : body.slug, depth: parent ? parent.depth + 1 : 0 },
  });
  await audit(req, 'category.create', 'Category', row.id);
  res.status(201).json(row);
});

catalogRouter.patch('/admin/categories/:id', requireAdmin, async (req, res) => {
  const body = parse(z.object(categoryShape).partial(), req.body);
  const row = await prisma.category.update({ where: { id: idParam(req) }, data: body });
  await audit(req, 'category.update', 'Category', row.id, { after: body });
  res.json(row);
});

const attributeSchema = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,59}$/),
  labelEn: z.string().min(1).max(120),
  labelKm: z.string().max(120).optional(),
  dataType: z.enum(['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'DATE']),
  unit: z.string().max(20).optional(),
  options: z.array(z.string().min(1).max(80)).max(100).optional(),
  isRequired: z.boolean().optional(),
  isFilterable: z.boolean().optional(),
  isComparable: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

catalogRouter.put('/admin/categories/:id/attributes', requireAdmin, async (req, res) => {
  const categoryId = idParam(req);
  const body = parse(attributeSchema, req.body);
  if (body.dataType.endsWith('SELECT') && !body.options?.length) throw badRequest('Select attributes need options');
  const row = await prisma.categoryAttribute.upsert({
    where: { categoryId_key: { categoryId, key: body.key } },
    create: { ...body, categoryId },
    update: body,
  });
  res.json(row);
});

catalogRouter.delete('/admin/attributes/:id', requireAdmin, async (req, res) => {
  await prisma.categoryAttribute.delete({ where: { id: idParam(req) } });
  res.status(204).end();
});

// Brands
catalogRouter.get('/brands', async (req, res) => {
  const { q } = parse(z.object({ q: z.string().max(80).optional() }), req.query);
  const data = await prisma.brand.findMany({
    where: q ? { name: { contains: q, mode: 'insensitive' } } : {},
    orderBy: { name: 'asc' },
    take: 50,
  });
  res.json({ data });
});

catalogRouter.post('/moderation/brands', requireModerator, async (req, res) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1).max(120),
      originCountry: z.string().length(2).toUpperCase().optional(),
      logoUrl: z.url().optional(),
      isVerified: z.boolean().optional(),
    }),
    req.body,
  );
  const row = await prisma.brand.create({ data: { ...body, slug: slugify(body.name) } });
  res.status(201).json(row);
});
