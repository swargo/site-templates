import { createHmac, timingSafeEqual } from 'node:crypto';
import { appSecret } from '@site-templates/auth/secret';

/*
 * Preview links (/blog/posts/<slug>?preview=<token>): the admin signs "this post, until
 * this time" with the app secret both apps share, and the blog shows that one post
 * unpublished only while the signature checks out. A link works for an hour, so a copied
 * link doesn't stay open forever.
 */

const LIFETIME_MS = 60 * 60 * 1000;

function sign(payload: string) {
  return createHmac('sha256', appSecret()).update(`blog-preview:${payload}`).digest('base64url');
}

/** A token for the preview link to one post. */
export function createPreviewToken(postId: string, now = Date.now()) {
  const payload = `${postId}.${now + LIFETIME_MS}`;
  return `${payload}.${sign(payload)}`;
}

/** The post id a token is for, or undefined if it's forged, mangled or expired. */
export function readPreviewToken(token: string, now = Date.now()): string | undefined {
  const [postId, expires, signature] = token.split('.');
  if (!postId || !expires || !signature) return undefined;
  const expected = Buffer.from(sign(`${postId}.${expires}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
  return Number(expires) > now ? postId : undefined;
}
