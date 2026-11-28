import 'dotenv/config';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

// Never send real messages from tests.
delete process.env.OTP_WEBHOOK_URL;
delete process.env.PUSH_WEBHOOK_URL;

// The tests wipe the database, so they only run against an explicit test database.
if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL to an empty, migrated test database');
if (process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL');
Object.assign(process.env, {
  NODE_ENV: 'test',
  PUBLIC_BASE_URL: 'http://localhost:4000',
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  JWT_ACCESS_SECRET: 'test-access-secret-0123456789-0123456789',
  OTP_SECRET: 'test-otp-secret-0123456789-0123456789-ab',
  UPLOAD_DIR: path.join(os.tmpdir(), 'cc-test-uploads'),
});

export async function startServer() {
  const { createApp } = await import('../src/app');
  const { attachSocket } = await import('../src/realtime/socket');
  const { prisma } = await import('../src/lib/prisma');
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename::text AS name FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('spatial_ref_sys', '_prisma_migrations')`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.name}"`).join(', ')} CASCADE`);
  const server: Server = createServer(createApp());
  const io = attachSocket(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    base,
    prisma,
    stop: async () => {
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await prisma.$disconnect();
    },
  };
}

export function client(base: string) {
  /** Calls the API and asserts the status code. */
  return async function call<T = any>(
    expected: number,
    method: string,
    url: string,
    { token, body, form, headers }: { token?: string; body?: unknown; form?: FormData; headers?: Record<string, string> } = {},
  ): Promise<T> {
    const res = await fetch(`${base}/api/v1${url}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    assert.equal(res.status, expected, `${method} ${url} -> ${res.status} ${text.slice(0, 600)}`);
    return json as T;
  };
}

export const pngFile = (visibility: 'PUBLIC' | 'PRIVATE') => {
  const form = new FormData();
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  form.set('visibility', visibility);
  form.set('file', new Blob([bytes], { type: 'image/png' }), 'x.png');
  return form;
};
