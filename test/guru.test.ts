import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KnowledgeBase, chunk, tokenize } from '../src/knowledge.ts';
import type { Source } from '../src/knowledge.ts';
import { Assistant, NOT_SURE } from '../src/assistant.ts';
import { report } from '../src/report.ts';

const sources = JSON.parse(readFileSync(new URL('../examples/knowledge.json', import.meta.url), 'utf8')) as Source[];
const kb = () => new KnowledgeBase().add(...sources);

// A stand-in model: answers from the first excerpt, or gives up when told the excerpts are thin.
const fakeModel = async (_system: string, prompt: string) => {
  const first = prompt.split('\n')[2] ?? '';
  return first.length > 20 ? first.slice(0, 120) : 'NO_ANSWER';
};

test('tokenize drops stop words and matches word forms', () => {
  assert.deepEqual(tokenize('How do you ship orders?'), ['ship', 'order']);
  assert.deepEqual(tokenize('Shipping'), tokenize('ships'));
});

test('long pages split into overlapping chunks', () => {
  const words = Array.from({ length: 300 }, (_, i) => `word${i}.`).join(' ');
  const parts = chunk({ id: 'x', url: '/x', title: 'X', text: words, updatedAt: '2026-01-01' }, 100, 20);
  assert.ok(parts.length >= 3);
  assert.ok(parts[1].text.startsWith(parts[0].text.split(' ').slice(-20)[0]));
});

test('search finds the right page and scores between 0 and 1', () => {
  const [top] = kb().search('How long does delivery take?');
  assert.equal(top.chunk.url, '/shipping');
  assert.ok(top.score >= 0.5 && top.score <= 1);
});

test('answers carry their sources', async () => {
  const guru = new Assistant(kb(), fakeModel);
  const a = await guru.ask('What is your returns policy?');
  assert.equal(a.kind, 'answer');
  if (a.kind === 'answer') assert.deepEqual(a.sources.map((s) => s.url), ['/returns']);
});

test('no good match means an honest "not sure" and a logged gap, without calling the model', async () => {
  let called = false;
  const guru = new Assistant(kb(), async () => { called = true; return 'invented answer'; });
  const a = await guru.ask('Is there a student discount?');
  assert.deepEqual(a, { kind: 'gap', text: NOT_SURE });
  assert.equal(called, false);
  await guru.ask('is there a STUDENT discount');
  assert.deepEqual(guru.gaps.top(), [{ question: 'Is there a student discount?', asked: 2, lastAsked: guru.gaps.top()[0].lastAsked }]);
});

test('the model giving up also counts as a gap', async () => {
  const guru = new Assistant(kb(), async () => 'NO_ANSWER');
  assert.equal((await guru.ask('How long does delivery take?')).kind, 'gap');
  assert.equal(guru.stats.answered, 0);
});

test('report shows unanswered questions and stale knowledge', async () => {
  const guru = new Assistant(kb(), fakeModel);
  await guru.ask('How long does delivery take?');
  await guru.ask('Do you ship to Canada?');
  const r = report(guru, new Date('2026-12-22'));
  assert.equal(r.questions, 2);
  assert.equal(r.answered, 1);
  assert.equal(r.unanswered[0].question, 'Do you ship to Canada?');
  assert.equal(r.knowledge.sources, sources.length);
  assert.equal(r.knowledge.stale[0].url, '/warranty');
});
