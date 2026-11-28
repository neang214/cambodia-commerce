import { Router } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env';
import { AppError, badRequest, forbidden, notFound } from '../lib/errors';
import { idParam, parse } from '../lib/http';
import { prisma } from '../lib/prisma';
import { signMedia, sha256, verifyMedia } from '../lib/tokens';
import { branchUserIds } from '../lib/access';
import { requireAuth, type AuthUser } from '../middleware/auth';
import { writeLimit } from '../middleware/limits';

export const mediaRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });

/** The file type comes from the bytes, never from the client's headers. */
function sniff(b: Buffer) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (b.toString('ascii', 0, 5) === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  return null;
}

const PRIVATE_HOST =
  /^(localhost|0\.0\.0\.0|::1|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|.*\.local$)/i;

function validateExternalImageUrl(raw: string): { href: string; mimeType: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw badRequest('Invalid image URL');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw badRequest('Image URL must start with http:// or https://');
  }
  if (PRIVATE_HOST.test(parsed.hostname)) {
    throw badRequest('Image URL host is not allowed');
  }
  const pathname = parsed.pathname.toLowerCase();
  const mimeType = pathname.endsWith('.png')
    ? 'image/png'
    : pathname.endsWith('.webp')
      ? 'image/webp'
      : pathname.endsWith('.gif')
        ? 'image/gif'
        : 'image/jpeg';
  return { href: parsed.toString(), mimeType };
}

async function uploadToCloudinary(
  buffer: Buffer,
  kind: { ext: string; mime: string },
  visibility: 'PUBLIC' | 'PRIVATE',
  publicId: string,
) {
  const cfg = env.cloudinary!;
  const folder = `cambodia-commerce/${visibility.toLowerCase()}`;
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash('sha1')
    .update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`)
    .digest('hex');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: kind.mime }), `${publicId}.${kind.ext}`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', timestamp);
  form.append('folder', folder);
  form.append('public_id', publicId);
  form.append('signature', signature);

  const resourceType = kind.ext === 'pdf' ? 'raw' : 'image';
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/${resourceType}/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => null)) as
    | { secure_url?: string; width?: number; height?: number; bytes?: number; error?: { message?: string } }
    | null;
  if (!res.ok || !data?.secure_url) {
    throw new AppError(502, 'UPLOAD_FAILED', data?.error?.message ?? 'Cloudinary upload failed');
  }
  return {
    secureUrl: data.secure_url,
    width: data.width ?? null,
    height: data.height ?? null,
    bytes: data.bytes ?? buffer.length,
  };
}

/**
 * Supports either:
 * 1) multipart/form-data with `file` (+ optional `visibility`), uploaded to Cloudinary (or local disk fallback), or
 * 2) JSON / form body with `url` (+ optional `visibility`) to register an external image link without uploading.
 */
mediaRouter.post('/media', requireAuth, writeLimit, upload.single('file'), async (req, res) => {
  const body = parse(
    z.object({
      visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
      url: z.string().trim().max(2048).optional(),
    }),
    req.body,
  );
  const { visibility } = body;

  // Option A: Pasted image URL (no file upload)
  if (!req.file && body.url) {
    const { href, mimeType } = validateExternalImageUrl(body.url);
    const id = randomUUID();
    const storageKey = `external:${id}:${href}`;
    const url = visibility === 'PUBLIC' ? href : `${env.PUBLIC_BASE_URL}/api/v1/media/${id}/file`;
    const media = await prisma.mediaAsset.create({
      data: {
        id,
        uploadedById: req.user!.id,
        visibility,
        storageKey,
        url,
        type: 'IMAGE',
        mimeType,
        sizeBytes: 0,
      },
    });
    res.status(201).json(media);
    return;
  }

  // Option B: File upload
  if (!req.file) throw badRequest('Attach a file in the "file" field or send an image "url"');
  const kind = sniff(req.file.buffer);
  if (!kind) throw badRequest('Only JPEG, PNG, WebP or PDF files are allowed');
  if (kind.ext === 'pdf' && visibility === 'PUBLIC') throw badRequest('PDF files must be private');

  const id = randomUUID();
  const checksum = sha256(req.file.buffer);

  if (env.cloudinary && !env.isTest) {
    const uploaded = await uploadToCloudinary(req.file.buffer, kind, visibility, id);
    const storageKey = `cloudinary:${id}:${uploaded.secureUrl}`;
    const url = visibility === 'PUBLIC' ? uploaded.secureUrl : `${env.PUBLIC_BASE_URL}/api/v1/media/${id}/file`;
    const media = await prisma.mediaAsset.create({
      data: {
        id,
        uploadedById: req.user!.id,
        visibility,
        storageKey,
        url,
        type: kind.ext === 'pdf' ? 'DOCUMENT' : 'IMAGE',
        mimeType: kind.mime,
        sizeBytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        checksum,
      },
    });
    res.status(201).json(media);
    return;
  }

  // Local disk fallback (when Cloudinary is not configured, or in test mode)
  const storageKey = `${visibility.toLowerCase()}/${randomUUID()}.${kind.ext}`;
  const file = path.join(env.uploadDir, storageKey);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, req.file.buffer);

  const url =
    visibility === 'PUBLIC' ? `${env.PUBLIC_BASE_URL}/uploads/${storageKey}` : `${env.PUBLIC_BASE_URL}/api/v1/media/${id}/file`;
  let media;
  try {
    media = await prisma.mediaAsset.create({
      data: {
        id,
        uploadedById: req.user!.id,
        visibility,
        storageKey,
        url,
        type: kind.ext === 'pdf' ? 'DOCUMENT' : 'IMAGE',
        mimeType: kind.mime,
        sizeBytes: req.file.size,
        checksum,
      },
    });
  } catch (err) {
    await unlink(file).catch(() => {});
    throw err;
  }
  res.status(201).json(media);
});

async function canRead(user: AuthUser, mediaId: string) {
  const media = await prisma.mediaAsset.findUnique({
    where: { id: mediaId },
    include: {
      messageAttachments: { include: { message: { include: { room: true, reports: { select: { id: true }, take: 1 } } } } },
      _count: { select: { verificationDocuments: true, reviewMedia: true } },
    },
  });
  if (!media) throw notFound('File');
  if (media.visibility === 'PUBLIC' || media.uploadedById === user.id) return media;
  const moderator = user.role === 'MODERATOR' || user.role === 'ADMIN';
  if (moderator && (media._count.verificationDocuments || media._count.reviewMedia)) return media;
  for (const { message } of media.messageAttachments) {
    // Moderators only see chat files from messages that someone reported.
    if (moderator && message.reports.length) return media;
    if (message.deletedAt) continue;
    if (message.room.buyerId === user.id) return media;
    if ((await branchUserIds(message.room.branchId, 'REPLY_CHAT')).includes(user.id)) return media;
  }
  throw forbidden();
}

/** Returns a link that works for five minutes, for use in <img> tags. */
mediaRouter.get('/media/:id/url', requireAuth, async (req, res) => {
  const media = await canRead(req.user!, idParam(req));
  const url = media.visibility === 'PUBLIC' ? media.url : `${media.url}?token=${signMedia(media.id)}`;
  res.json({ url, expiresIn: media.visibility === 'PUBLIC' ? null : 300 });
});

function remoteUrlFromKey(storageKey: string): string | null {
  const match = /^(?:cloudinary|external):[^:]+:(https?:\/\/.+)$/.exec(storageKey);
  return match ? match[1]! : null;
}

mediaRouter.get('/media/:id/file', async (req, res) => {
  const id = idParam(req);
  const { token } = parse(z.object({ token: z.string() }), req.query);
  verifyMedia(token, id);
  const media = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!media) throw notFound('File');
  res.setHeader('Cache-Control', 'private, max-age=300');

  const remote = remoteUrlFromKey(media.storageKey);
  if (remote) {
    const upstream = await fetch(remote, { signal: AbortSignal.timeout(15_000) });
    if (!upstream.ok) throw notFound('File');
    const bytes = Buffer.from(await upstream.arrayBuffer());
    res.type(media.mimeType).send(bytes);
    return;
  }
  res.type(media.mimeType).sendFile(media.storageKey, { root: env.uploadDir });
});

/** Ensures every id is a file the user uploaded, with the required visibility. */
export async function ownMedia(userId: string, ids: string[], visibility: 'PUBLIC' | 'PRIVATE', imagesOnly = true) {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  const rows = await prisma.mediaAsset.findMany({
    where: { id: { in: unique }, uploadedById: userId, visibility, ...(imagesOnly ? { type: 'IMAGE' } : {}) },
  });
  if (rows.length !== unique.length) {
    throw badRequest(`Files must be your own ${visibility.toLowerCase()} ${imagesOnly ? 'images' : 'uploads'}`);
  }
  return rows;
}
export const ownPublicImage = async (userId: string, id: string) => (await ownMedia(userId, [id], 'PUBLIC'))[0]!;
