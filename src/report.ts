// The owner's report: what visitors asked that Guru could not answer, and how old its knowledge is.

import type { Assistant } from './assistant.ts';

export function report(assistant: Assistant, now = new Date(), staleAfterDays = 180) {
  const ages = [...assistant.kb.sources.values()].map((s) => ({
    title: s.title,
    url: s.url,
    days: Math.floor((now.getTime() - new Date(s.updatedAt).getTime()) / 86_400_000),
  }));
  const stale = ages.filter((a) => a.days > staleAfterDays).sort((a, b) => b.days - a.days);
  return {
    questions: assistant.stats.questions,
    answered: assistant.stats.answered,
    unanswered: assistant.gaps.top().map(({ question, asked }) => ({ question, asked })),
    knowledge: {
      sources: ages.length,
      oldest_days: ages.length ? Math.max(...ages.map((a) => a.days)) : 0,
      stale_sources: stale.length,
      stale: stale.slice(0, 10),
    },
  };
}
