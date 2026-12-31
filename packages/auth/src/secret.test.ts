import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readExpiringToken, readToken, signExpiringToken, signToken } from './secret';

test('a signed token reads back only for its purpose', () => {
  const token = signToken('a', 'payload.with.dots');
  assert.equal(readToken('a', token), 'payload.with.dots');
  assert.equal(readToken('b', token), undefined);
});

test('a changed payload or signature is rejected', () => {
  const token = signToken('a', 'order-1');
  assert.equal(readToken('a', token.replace('order-1', 'order-2')), undefined);
  assert.equal(readToken('a', `${token}x`), undefined);
  assert.equal(readToken('a', 'no-signature'), undefined);
});

test('an expiring token works until it expires', () => {
  const now = 1_000_000;
  const token = signExpiringToken('a', 'order-1', 60_000, now);
  assert.equal(readExpiringToken('a', token, now + 59_999), 'order-1');
  assert.equal(readExpiringToken('a', token, now + 60_000), undefined);
  assert.equal(readExpiringToken('b', token, now), undefined);
});

test('an expiring token keeps dots in its payload', () => {
  const token = signExpiringToken('a', 'x.y', 1000, 0);
  assert.equal(readExpiringToken('a', token, 1), 'x.y');
});
