import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { decryptToken, encryptToken } from './token-crypto';

const key = randomBytes(32).toString('base64');

test('a token round-trips and is different each time', () => {
  const a = encryptToken('EAAA-secret', key);
  assert.notEqual(a, encryptToken('EAAA-secret', key));
  assert.equal(decryptToken(a, key), 'EAAA-secret');
});

test('a changed token or the wrong key is rejected', () => {
  const stored = encryptToken('EAAA-secret', key);
  const parts = stored.split('.');
  parts[3] = Buffer.from('tampered').toString('base64url');
  assert.throws(() => decryptToken(parts.join('.'), key));
  assert.throws(() => decryptToken(stored, randomBytes(32).toString('base64')));
  assert.throws(() => encryptToken('x', Buffer.from('short').toString('base64')));
});

test('a shortened authentication tag is rejected', () => {
  const [version, iv, tag, data] = encryptToken('EAAA-secret', key).split('.');
  const short = Buffer.from(tag!, 'base64url').subarray(0, 4).toString('base64url');
  assert.throws(() => decryptToken([version, iv, short, data].join('.'), key));
});
