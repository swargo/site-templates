import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Whether a webhook call really came from Square: its x-square-hmacsha256-signature header
 * is an HMAC-SHA256 of the notification URL followed by the raw body. The URL is the one
 * registered with Square, never one built from the request, which differs behind Vercel's
 * rewrites. Compared in constant time (the SDK's helper uses ===).
 */
export function verifySquareWebhook({ body, signature, signatureKey, notificationUrl }: { body: string; signature: string | null; signatureKey: string; notificationUrl: string }) {
  if (!signature) return false;
  const expected = createHmac('sha256', signatureKey).update(notificationUrl + body).digest();
  const given = Buffer.from(signature, 'base64');
  return given.length === expected.length && timingSafeEqual(given, expected);
}
