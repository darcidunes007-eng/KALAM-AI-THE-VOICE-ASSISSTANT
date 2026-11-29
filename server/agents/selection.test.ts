import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_REGISTRY, getPublicRegistrySummary } from './registry';
import {
  checkAndScrubSensitiveData,
  classifyCitizenIntent,
  selectSpecialistAgents,
} from './selection';
import { SharedContextCache } from './contextManager';
import { buildSpokenSummary } from './orchestrator';

test('agent registry contains at least 125 unique specialist agents across Groups A-I', () => {
  assert.ok(AGENT_REGISTRY.length >= 125, `Expected >= 125 agents, got ${AGENT_REGISTRY.length}`);
  const ids = new Set(AGENT_REGISTRY.map((a) => a.id));
  assert.equal(ids.size, AGENT_REGISTRY.length, 'Agent IDs must be unique');

  const summary = getPublicRegistrySummary();
  assert.equal(summary.groups.length, 9);
  for (const group of summary.groups) {
    assert.ok(group.agents.length >= 10, `Group ${group.code} has ${group.agents.length} agents`);
  }
});

test('selectSpecialistAgents activates scholarship specialists for scholarship questions without unrelated civic agents', () => {
  const intent = classifyCitizenIntent({
    message: 'My scholarship has been pending for two months.',
    language: 'English',
    hasAttachment: false,
    history: [],
  });
  assert.equal(intent.primaryDomain, 'scholarship');
  assert.ok(intent.secondaryDomains.includes('delay'));

  const selected = selectSpecialistAgents({
    intent,
    language: 'English',
    enableSearch: true,
    hasAttachment: false,
  });

  const names = selected.allSelected.map((a) => a.name);
  assert.ok(names.includes('Conversation Agent'));
  assert.ok(names.includes('Scholarship Discovery Agent'));
  assert.ok(names.includes('Service Delay Agent'));
  assert.ok(names.includes('Government Research Agent'));
  assert.ok(names.includes('Speech Response Agent'));
  assert.ok(!names.includes('Garbage Management Agent'));
  assert.ok(!names.includes('Streetlight Agent'));
  assert.ok(selected.allSelected.length <= 16, 'Must not activate excessive unrelated agents');
});

test('selectSpecialistAgents activates civic & Tamil agents for Tamil garbage complaint', () => {
  const intent = classifyCitizenIntent({
    message: 'Where can I report garbage accumulation in my area?',
    language: 'Tamil',
    hasAttachment: false,
    history: [],
  });
  assert.equal(intent.primaryDomain, 'civic_complaint');
  assert.equal(intent.stateHint, 'Tamil Nadu');

  const selected = selectSpecialistAgents({
    intent,
    language: 'Tamil',
    enableSearch: true,
    hasAttachment: false,
  });

  const names = selected.allSelected.map((a) => a.name);
  assert.ok(names.includes('Tamil Language Agent'));
  assert.ok(names.includes('Civic Complaint Agent'));
  assert.ok(names.includes('Garbage Management Agent'));
  assert.ok(names.includes('Local Authority Identification Agent'));
  assert.ok(names.includes('Complaint Letter Generation Agent'));
  assert.ok(!names.includes('Scholarship Discovery Agent'));
});

test('selectSpecialistAgents activates Document & OCR specialists when attachment is provided', () => {
  const intent = classifyCitizenIntent({
    message: 'Explain this notice',
    language: 'Hindi',
    hasAttachment: true,
    history: [],
  });
  assert.equal(intent.primaryDomain, 'document_analysis');

  const selected = selectSpecialistAgents({
    intent,
    language: 'Hindi',
    enableSearch: true,
    hasAttachment: true,
  });
  const names = selected.allSelected.map((a) => a.name);
  assert.ok(names.includes('Document Understanding Agent'));
  assert.ok(names.includes('OCR Processing Agent'));
  assert.ok(names.includes('Hindi Language Agent'));
});

test('checkAndScrubSensitiveData masks OTP, PIN, and 12-digit Aadhaar patterns', () => {
  const res = checkAndScrubSensitiveData('My Aadhaar is 1234 5678 9012 and OTP is 482910');
  assert.equal(res.hasSensitiveCredential, true);
  assert.ok(!res.scrubbedText.includes('1234 5678 9012'));
  assert.ok(!res.scrubbedText.includes('482910'));
  assert.ok(res.warnings.length >= 2);
});

test('SharedContextCache deduplicates concurrent executions and caches fresh hits', async () => {
  const cache = new SharedContextCache(60_000, 10);
  const key = cache.buildKey({
    message: 'How can I apply for NSP scholarship?',
    language: 'English',
    enableSearch: true,
    domain: 'scholarship',
  });

  let callCount = 0;
  const executor = async () => {
    callCount += 1;
    await new Promise((r) => setTimeout(r, 15));
    return { text: 'Apply on scholarships.gov.in', sources: [], searchUsed: true };
  };

  const [a, b] = await Promise.all([cache.dedupeRun(key, executor), cache.dedupeRun(key, executor)]);
  assert.equal(callCount, 1);
  assert.equal(a.entry.text, 'Apply on scholarships.gov.in');
  assert.equal(b.entry.text, 'Apply on scholarships.gov.in');

  const c = await cache.dedupeRun(key, executor);
  assert.equal(callCount, 1);
  assert.equal(c.fromCache, true);
});

test('buildSpokenSummary strips markdown and draft letter fences cleanly', () => {
  const md = `## Overview
You can apply through the National Scholarship Portal. Check your bonafide certificate first.

\`\`\`letter
To,
The Officer
\`\`\`
`;
  const spoken = buildSpokenSummary(md);
  assert.ok(spoken.includes('National Scholarship Portal'));
  assert.ok(!spoken.includes('```'));
  assert.ok(!spoken.includes('The Officer'));
});
