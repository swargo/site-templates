import { ADMIN, FEATURES } from './features';

/*
 * Response headers that protect every page, for each app's next.config `headers()`. No
 * design-system import, so next.config files can load it.
 *
 * - No framing by other sites (frame-ancestors, X-Frame-Options), so a signed-in admin can't
 *   be tricked into clicking hidden buttons (clickjacking).
 * - base-uri and object-src limits, which close two ways injected markup could load code.
 * - nosniff, so browsers don't guess a file's type (an upload served as a script).
 * - Referrer-Policy, so private links (booking and preview tokens) aren't sent to other sites.
 * - HSTS, so browsers only use HTTPS. Without includeSubDomains, so a client's other
 *   subdomains aren't affected.
 * - Permissions-Policy, turning off browser features no page here uses.
 *
 * Not a strict script policy (script-src with nonces): that needs every page rendered per
 * request. See TODO.md.
 */
const HEADERS = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
];

/** For an app with its own base path (admin, blog, shop, scheduler): every page it serves. */
export const securityHeaders = () => [{ source: '/:path*', headers: HEADERS }];

/**
 * For the landing app: every page except the other apps' paths. Locally it proxies those,
 * and they send their own headers (twice would make X-Frame-Options invalid).
 */
export const landingSecurityHeaders = () => {
  const others = [ADMIN.path, ...Object.values(FEATURES).map((f) => f.path), '/__nextjs_font'].map((p) => p.slice(1)).join('|');
  return [{ source: `/:path((?!(?:${others})(?:/|$)).*)`, headers: HEADERS }];
};
