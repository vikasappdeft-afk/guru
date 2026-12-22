// Answer from the site's own knowledge, or say "not sure" and log the gap. Never guess.

import type { Hit, KnowledgeBase } from './knowledge.ts';

export type Answer =
  | { kind: 'answer'; text: string; sources: { title: string; url: string }[] }
  | { kind: 'gap'; text: string };

export type Generate = (system: string, prompt: string) => Promise<string>;

export const NOT_SURE = "I'm not sure about that one, and I'd rather not guess. I've passed the question on to the team.";
const NO_ANSWER_TOKEN = 'NO_ANSWER';

export class GapLog {
  entries = new Map<string, { question: string; asked: number; lastAsked: string }>();

  add(question: string, at = new Date()): void {
    const key = question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
    const e = this.entries.get(key) ?? { question: question.trim(), asked: 0, lastAsked: at.toISOString() };
    e.asked += 1;
    e.lastAsked = at.toISOString();
    this.entries.set(key, e);
  }

  top(limit = 20) {
    return [...this.entries.values()].sort((a, b) => b.asked - a.asked).slice(0, limit);
  }
}

export class Assistant {
  stats = { questions: 0, answered: 0 };
  kb: KnowledgeBase;
  generate: Generate;
  gaps: GapLog;
  minScore: number;

  constructor(kb: KnowledgeBase, generate: Generate, gaps = new GapLog(), minScore = 0.5) {
    this.kb = kb;
    this.generate = generate;
    this.gaps = gaps;
    this.minScore = minScore;
  }

  async ask(question: string): Promise<Answer> {
    this.stats.questions += 1;
    const hits = this.kb.search(question).filter((h) => h.score >= this.minScore);
    if (!hits.length) return this.gap(question);

    const text = (await this.generate(SYSTEM, prompt(question, hits))).trim();
    // The model is told to give up rather than stretch thin context. That counts as a gap too.
    if (!text || text.includes(NO_ANSWER_TOKEN)) return this.gap(question);

    this.stats.answered += 1;
    const seen = new Set<string>();
    const sources = hits.filter((h) => !seen.has(h.chunk.url) && seen.add(h.chunk.url))
      .map((h) => ({ title: h.chunk.title, url: h.chunk.url }));
    return { kind: 'answer', text, sources };
  }

  private gap(question: string): Answer {
    this.gaps.add(question);
    return { kind: 'gap', text: NOT_SURE };
  }
}

const SYSTEM = `You answer visitors' questions for a website, using only the excerpts provided.
If the excerpts do not clearly answer the question, reply with exactly ${NO_ANSWER_TOKEN}.
Keep answers short and plain. Do not mention the excerpts.`;

function prompt(question: string, hits: Hit[]): string {
  const context = hits.map((h, i) => `[${i + 1}] ${h.chunk.title}\n${h.chunk.text}`).join('\n\n');
  return `Excerpts:\n${context}\n\nQuestion: ${question}`;
}

/** Generate with the Anthropic Messages API. */
export function claude(apiKey: string, model = 'claude-haiku-4-5'): Generate {
  return async (system, userPrompt) => {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 400, system, messages: [{ role: 'user', content: userPrompt }] }),
    });
    if (!res.ok) throw new Error(`Claude API answered ${res.status}`);
    const data = await res.json() as { content: { type: string; text?: string }[] };
    return data.content.map((b) => b.text ?? '').join('');
  };
}
