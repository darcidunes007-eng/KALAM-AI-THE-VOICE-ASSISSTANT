import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  matchBestSpeechVoice,
  detectLanguageFromText,
} from './languages';
import {
  sanitizeExternalUrl,
  classifyGovDomain,
  normalizeOfficialSources,
  parseAssistantResponse,
} from './responseParser';
import { validateAttachmentFile } from './fileValidation';

test('supports all 12 required Indian languages', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 12);
  const expected = [
    'English',
    'Tamil',
    'Hindi',
    'Telugu',
    'Malayalam',
    'Kannada',
    'Bengali',
    'Marathi',
    'Gujarati',
    'Punjabi',
    'Odia',
    'Urdu',
  ];
  for (const lang of expected) {
    assert.equal(isSupportedLanguage(lang), true);
  }
  assert.equal(isSupportedLanguage('Klingon'), false);
});

test('matchBestSpeechVoice never silently falls back to unrelated language', () => {
  const voices = [
    { lang: 'en-US', name: 'English US' },
    { lang: 'hi-IN', name: 'Hindi IN' },
  ];
  assert.equal(matchBestSpeechVoice(voices, 'ta-IN'), null);
  assert.equal(matchBestSpeechVoice(voices, 'hi-IN')?.name, 'Hindi IN');
  assert.equal(matchBestSpeechVoice(voices, 'en-IN')?.name, 'English US');
});

test('detectLanguageFromText identifies native Indian scripts accurately', () => {
  assert.equal(detectLanguageFromText('அரசு உதவித்தொகை'), 'Tamil');
  assert.equal(detectLanguageFromText('छात्रवृत्ति योजना'), 'Hindi');
  assert.equal(detectLanguageFromText('माझ्या अर्जाची स्थिती काय आहे'), 'Marathi');
  assert.equal(detectLanguageFromText('സ്കോളർഷിപ്പ് അപേക്ഷ'), 'Malayalam');
  assert.equal(detectLanguageFromText('Scholarship form status'), null);
});

test('sanitizeExternalUrl blocks dangerous schemes and private IPs', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('http://127.0.0.1:3000'), null);
  assert.equal(sanitizeExternalUrl('http://169.254.169.254/latest'), null);
  assert.equal(sanitizeExternalUrl('https://scholarships.gov.in/'), 'https://scholarships.gov.in/');
});

test('classifyGovDomain identifies central and state official Indian domains', () => {
  assert.deepEqual(classifyGovDomain('scholarships.gov.in'), { isVerifiedGov: true, tier: 'central' });
  assert.deepEqual(classifyGovDomain('tn.gov.in'), { isVerifiedGov: true, tier: 'state' });
  assert.deepEqual(classifyGovDomain('nic.in'), { isVerifiedGov: true, tier: 'central' });
  assert.deepEqual(classifyGovDomain('example.com'), { isVerifiedGov: false, tier: 'public' });
});

test('parseAssistantResponse extracts draft letter and sorts official sources first', () => {
  const raw = `## Summary
Here is how to report a streetlight issue.

## Draft Letter
To,
The Municipal Commissioner,
Ward 14

Subject: Request to repair streetlight`;

  const parsed = parseAssistantResponse(raw, [
    { title: 'Community Blog', url: 'https://example.org/post' },
    { title: 'CPGRAMS Official Portal', url: 'https://pgportal.gov.in/' },
  ]);

  assert.ok(parsed.draftLetter?.includes('The Municipal Commissioner'));
  assert.ok(!parsed.markdownBody.includes('The Municipal Commissioner'));
  assert.equal(parsed.sources.length, 2);
  assert.equal(parsed.sources[0].domain, 'pgportal.gov.in');
  assert.equal(parsed.sources[0].isVerifiedGov, true);
});

test('parseAssistantResponse extracts formal draft letter from ```text code fence', () => {
  const raw = `## Guidance
Please follow up using this template.

\`\`\`text
To,
The Zonal Officer,
Greater Chennai Corporation

Subject: Request for Garbage Clearance

Respected Sir/Madam,
Kindly clear uncollected waste on our street.

Sincerely,
[Your Name]
\`\`\``;

  const parsed = parseAssistantResponse(raw);
  assert.ok(parsed.draftLetter?.includes('Greater Chennai Corporation'));
  assert.ok(!parsed.markdownBody.includes('```text'));
});

test('validateAttachmentFile enforces MIME types and 5MB cap', () => {
  assert.equal(validateAttachmentFile({ name: 'notice.png', type: 'image/png', size: 1024 }).valid, true);
  assert.equal(validateAttachmentFile({ name: 'script.exe', type: 'application/x-msdownload', size: 1024 }).valid, false);
  assert.equal(validateAttachmentFile({ name: 'huge.jpg', type: 'image/jpeg', size: 6 * 1024 * 1024 }).valid, false);
});
