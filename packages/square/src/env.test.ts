import assert from 'node:assert/strict';
import { test } from 'node:test';
import { environmentMismatch, squareEnvironment } from './env';

test('sandbox application ids only go with the sandbox', () => {
  assert.equal(environmentMismatch('sandbox-sq0idb-abc', 'sandbox'), false);
  assert.equal(environmentMismatch('sq0idp-abc', 'production'), false);
  assert.equal(environmentMismatch('sq0idp-abc', 'sandbox'), true);
  assert.equal(environmentMismatch('sandbox-sq0idb-abc', 'production'), true);
});

test('SQUARE_ENVIRONMENT is read loosely but never guessed', () => {
  const before = process.env.SQUARE_ENVIRONMENT;
  try {
    delete process.env.SQUARE_ENVIRONMENT;
    assert.equal(squareEnvironment(), 'sandbox');
    process.env.SQUARE_ENVIRONMENT = ' Production ';
    assert.equal(squareEnvironment(), 'production');
    process.env.SQUARE_ENVIRONMENT = 'prod';
    assert.throws(() => squareEnvironment());
  } finally {
    if (before === undefined) delete process.env.SQUARE_ENVIRONMENT;
    else process.env.SQUARE_ENVIRONMENT = before;
  }
});
