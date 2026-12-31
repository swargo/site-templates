import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/*
 * The business's Square OAuth tokens are stored encrypted (AES-256-GCM), so a copy of the
 * database alone can't act on their Square account. The key is SQUARE_TOKEN_KEY: 32 random
 * bytes as base64 (`openssl rand -base64 32`).
 */

const VERSION = 'v1';

function key(base64Key: string) {
  const bytes = Buffer.from(base64Key, 'base64');
  if (bytes.length !== 32) throw new Error('SQUARE_TOKEN_KEY must be 32 bytes as base64: generate one with `openssl rand -base64 32`.');
  return bytes;
}

/** "v1.<iv>.<tag>.<ciphertext>", all base64url. */
export function encryptToken(plain: string, base64Key: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(base64Key), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [VERSION, ...[iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url'))].join('.');
}

/** The token encryptToken stored. Throws if it was changed or the key is wrong. */
export function decryptToken(stored: string, base64Key: string) {
  const [version, iv, tag, data] = stored.split('.');
  if (version !== VERSION || !iv || !tag || !data) throw new Error('Not an encrypted Square token.');
  // A full-length tag only: Node otherwise accepts truncated ones, which are easier to forge.
  const decipher = createDecipheriv('aes-256-gcm', key(base64Key), Buffer.from(iv, 'base64url'), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
}
