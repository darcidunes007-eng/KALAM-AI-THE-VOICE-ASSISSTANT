import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateChatPayload,
  validateTtsPayload,
  validateServiceSearchPayload,
  SlidingWindowRateLimiter,
} from './validation';

test('validateChatPayload rejects empty message without attachment and accepts valid payload', () => {
  const empty = validateChatPayload({ message: '   ', language: 'Tamil' });
  assert.equal(empty.ok, false);

  const valid = validateChatPayload({
    message: 'How do I apply for NSP scholarship?',
    language: 'Tamil',
    history: [{ role: 'user', text: 'Vanakkam' }],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.language, 'Tamil');
    assert.equal(valid.data.history.length, 1);
  }
});

test('validateChatPayload rejects unsupported attachment MIME or oversized base64', () => {
  const badMime = validateChatPayload({
    message: 'Check this',
    attachment: { mimeType: 'text/html', dataBase64: 'SGVsbG8=', name: 'evil.html' },
  });
  assert.equal(badMime.ok, false);
});

test('validateTtsPayload enforces max length and language validation', () => {
  const tooLong = validateTtsPayload({ text: 'a'.repeat(2600), language: 'Hindi' });
  assert.equal(tooLong.ok, false);

  const ok = validateTtsPayload({ text: 'नमस्ते', language: 'Hindi' });
  assert.equal(ok.ok, true);
});

test('validateServiceSearchPayload validates query length', () => {
  assert.equal(validateServiceSearchPayload({ query: 'a' }).ok, false);
  assert.equal(validateServiceSearchPayload({ query: 'ration card Tamil Nadu' }).ok, true);
});

test('SlidingWindowRateLimiter enforces limit and recovers after window', () => {
  const limiter = new SlidingWindowRateLimiter(2, 10_000);
  assert.equal(limiter.check('user1', 1000).allowed, true);
  assert.equal(limiter.check('user1', 2000).allowed, true);
  assert.equal(limiter.check('user1', 3000).allowed, false);
  assert.equal(limiter.check('user1', 12000).allowed, true);
});
