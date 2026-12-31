import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMoney, fromCents } from './money';

test('cents convert and format without float drift', () => {
  assert.equal(fromCents(3850), 38.5);
  assert.equal(formatMoney(3850, 'USD'), '$38.50');
  assert.equal(formatMoney(10, 'usd'), '$0.10');
});
