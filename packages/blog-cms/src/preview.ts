import { readToken, signToken } from '@site-templates/auth/secret';

/*
 * Preview links (/blog/posts/<slug>?preview=<token>): the admin signs "this post, until
 * this time" with the app secret both apps share, and the blog shows that one post
 * unpublished only while the signature checks out. A link works for an hour, so a copied
 * link doesn't stay open forever.
 */

const LIFETIME_MS = 60 * 60 * 1000;

/** A token for the preview link to one post. */
export function createPreviewToken(postId: string, now = Date.now()) {
  return signToken('blog-preview', `${postId}.${now + LIFETIME_MS}`);
}

/** The post id a token is for, or undefined if it's forged, mangled or expired. */
export function readPreviewToken(token: string, now = Date.now()): string | undefined {
  const [postId, expires] = readToken('blog-preview', token)?.split('.') ?? [];
  return postId && Number(expires) > now ? postId : undefined;
}
