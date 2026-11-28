import { env } from '../config/env';
import { logger } from './logger';

/**
 * Outbound delivery. In development, messages are printed to the console.
 * In production, point the webhook URLs at your SMS/email and push services.
 */
export const testOutbox = new Map<string, string>(); // destination -> last code (tests only)

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
}

export async function sendOtp(destination: string, code: string) {
  if (env.isTest) return void testOutbox.set(destination, code);
  if (env.OTP_WEBHOOK_URL) return post(env.OTP_WEBHOOK_URL, { destination, code });
  logger.info(`[dev] verification code for ${destination}: ${code}`);
}

export type PushMessage = {
  tokens: { token: string; platform: string; provider: string }[];
  title: string;
  body: string;
  data: unknown;
};

export async function sendPush(message: PushMessage) {
  if (env.PUSH_WEBHOOK_URL) return post(env.PUSH_WEBHOOK_URL, message);
  logger.info({ title: message.title, devices: message.tokens.length }, '[dev] push notification');
}
