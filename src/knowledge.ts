// Knowledge base: split a site's pages into chunks and rank them against a question with BM25.
// Small, dependency-free and good enough to decide one thing reliably: is there a real match?

export type Source = { id: string; url: string; title: string; text: string; updatedAt: string };
export type Chunk = { sourceId: string; url: string; title: string; text: string; terms: string[] };
export type Hit = { chunk: Chunk; score: number };

const STOP = new Set(('a an and are as at be by can do does for from has have how i if in is it its me my of on or ' +
  'our so that the their there this to was we what when where which who why will with you your').split(' '));

export function tokenize(text: string): string[] {
  return text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);
}

// A light stemmer: enough to match "ship", "ships", "shipping" and "shipped", or "take" and "takes".
function stem(t: string): string {
  if (t.length <= 3) return t;
  let s = t.replace(/(ss|ch|sh|x)es$/, '$1');
  if (s === t) s = t.replace(/([^s])s$/, '$1');
  if (s === t && t.length > 5) s = t.replace(/(ing|ed)$/, '').replace(/([^aeiouls])\1$/, '$1');
  return s;
}

/** Split text into overlapping windows of roughly `size` words, on sentence boundaries where possible. */
export function chunk(source: Source, size = 120, overlap = 30): Chunk[] {
  const sentences = source.text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const chunks: Chunk[] = [];
  let words: string[] = [];
  const flush = () => {
    if (!words.length) return;
    const text = words.join(' ');
    chunks.push({ sourceId: source.id, url: source.url, title: source.title, text, terms: tokenize(`${source.title} ${text}`) });
    words = words.slice(-overlap);
  };
  for (const s of sentences) {
    const w = s.split(' ');
    if (words.length + w.length > size) flush();
    words.push(...w);
  }
  if (words.length > overlap || chunks.length === 0) flush();
  return chunks;
}

export class KnowledgeBase {
  sources = new Map<string, Source>();
  chunks: Chunk[] = [];
  private df = new Map<string, number>();
  private avgLen = 0;

  add(...sources: Source[]): this {
    for (const s of sources) {
      this.sources.set(s.id, s);
      this.chunks = this.chunks.filter((c) => c.sourceId !== s.id).concat(chunk(s));
    }
    this.reindex();
    return this;
  }

  private reindex(): void {
    this.df.clear();
    for (const c of this.chunks) for (const t of new Set(c.terms)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    this.avgLen = this.chunks.reduce((n, c) => n + c.terms.length, 0) / Math.max(this.chunks.length, 1);
  }

  /**
   * BM25 (k1 = 1.2, b = 0.75), normalised by the query's total IDF, so the score reads as
   * "how much of what makes this question specific does this chunk cover" (0..1).
   */
  search(question: string, limit = 4): Hit[] {
    const q = [...new Set(tokenize(question))];
    if (!q.length || !this.chunks.length) return [];
    const N = this.chunks.length;
    const idf = (t: string) => Math.log(1 + (N - (this.df.get(t) ?? 0) + 0.5) / ((this.df.get(t) ?? 0) + 0.5));
    const best = q.reduce((n, t) => n + idf(t), 0);   // every term matched once, at average length
    const hits = this.chunks.map((c) => {
      const tf = new Map<string, number>();
      for (const t of c.terms) tf.set(t, (tf.get(t) ?? 0) + 1);
      let score = 0;
      for (const t of q) {
        const f = tf.get(t) ?? 0;
        if (f) score += idf(t) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * c.terms.length / this.avgLen));
      }
      return { chunk: c, score: Math.min(score / best, 1) };
    });
    return hits.filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
  }
}
