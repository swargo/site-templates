import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { WebhooksHelper } from 'square';
import { verifySquareWebhook } from './webhook';

const signatureKey = 'test-signature-key';
const notificationUrl = 'https://example.com/order/api/square/webhook';
const body = '{"event_id":"abc","type":"payment.updated"}';
const sign = (text: string) => createHmac('sha256', signatureKey).update(text).digest('base64');

test('accepts a signature over the URL and body', async () => {
  const signature = sign(notificationUrl + body);
  assert.equal(verifySquareWebhook({ body, signature, signatureKey, notificationUrl }), true);
  assert.equal(await WebhooksHelper.verifySignature({ requestBody: body, signatureHeader: signature, signatureKey, notificationUrl }), true);
});

test('rejects a changed body, another URL, a missing or malformed signature', () => {
  const signature = sign(notificationUrl + body);
  assert.equal(verifySquareWebhook({ body: body.replace('abc', 'abd'), signature, signatureKey, notificationUrl }), false);
  assert.equal(verifySquareWebhook({ body, signature, signatureKey, notificationUrl: 'https://evil.example/hook' }), false);
  assert.equal(verifySquareWebhook({ body, signature: null, signatureKey, notificationUrl }), false);
  assert.equal(verifySquareWebhook({ body, signature: 'short', signatureKey, notificationUrl }), false);
});
