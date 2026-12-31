import { createHmac, timingSafeEqual } from 'node:crypto';

const DEV_SECRET = 'dev-only-secret-change-me-in-production-0000';

/**
 * The secret that signs admin sessions, blog preview links and booking links. Required on Vercel; local
 * development falls back to a fixed one.
 */
export function appSecret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (value) return value;
  if (process.env.VERCEL) {
    throw new Error(
      'BETTER_AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and add it in Vercel → ' +
        'Settings → Environment Variables (Production and Preview), then redeploy.',
    );
  }
  return DEV_SECRET;
}

/**
 * `payload` with a signature, as "<payload>.<signature>": anyone can read the payload, but
 * not change it or make one. `purpose` keeps one feature's tokens from working in another.
 */
export function signToken(purpose: string, payload: string) {
  return `${payload}.${signature(purpose, payload)}`;
}

/** The payload of a token signToken made for `purpose`, or undefined if it's forged or mangled. */
export function readToken(purpose: string, token: string): string | undefined {
  const dot = token.lastIndexOf('.');
  if (dot < 1) return undefined;
  const payload = token.slice(0, dot);
  const expected = Buffer.from(signature(purpose, payload));
  const given = Buffer.from(token.slice(dot + 1));
  return given.length === expected.length && timingSafeEqual(given, expected) ? payload : undefined;
}

/** Like signToken, but the token stops working after `lifetimeMs`. */
export function signExpiringToken(purpose: string, payload: string, lifetimeMs: number, now = Date.now()) {
  return signToken(purpose, `${payload}.${now + lifetimeMs}`);
}

/** The payload of a signExpiringToken token, or undefined if it's forged, mangled or expired. */
export function readExpiringToken(purpose: string, token: string, now = Date.now()): string | undefined {
  const signed = readToken(purpose, token);
  if (!signed) return undefined;
  const dot = signed.lastIndexOf('.');
  return dot > 0 && Number(signed.slice(dot + 1)) > now ? signed.slice(0, dot) : undefined;
}

const signature = (purpose: string, payload: string) => createHmac('sha256', appSecret()).update(`${purpose}:${payload}`).digest('base64url');
