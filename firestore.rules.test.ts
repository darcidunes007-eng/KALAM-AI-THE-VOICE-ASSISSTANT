import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('DRAFT_firestore.rules', 'utf8');

test('rules enforce version 2 and global default-deny safety net', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2'/);
  assert.match(rulesContent, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
});

test('rules enforce email_verified, isValidId, and server request.time', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /request\.time/);
});

test('rules isolate users and enforce Master Gate parent get() for messages', () => {
  assert.match(rulesContent, /allow list:\s*if[^;]*resource\.data\.userId\s*==\s*request\.auth\.uid/);
  assert.match(rulesContent, /get\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/conversations\/\$\(conversationId\)\)/);
});

test('rules block shadow fields with hasOnly and affectedKeys', () => {
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});
