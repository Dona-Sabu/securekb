import { tokenize } from "./tokenize.js";

export interface Bm25Options {
  /** How fast repeating a word stops helping. Higher = repeats keep counting longer. */
  k1: number;
  /** How much to punish long documents. 0 = ignore length, 1 = fully normalize. */
  b: number;
}
export const DEFAULT_BM25: Bm25Options = { k1: 1.2, b: 0.75 };

export interface Scored {
  index: number; // position of the document in the list the index was built from
  score: number;
}

/**
 * BM25 keyword search, written out in full.
 *
 * For one query word in one document, the score is:
 *
 *     idf(word) * tf * (k1 + 1) / ( tf + k1 * (1 - b + b * docLen / avgLen) )
 *
 *   tf   = how many times the word appears in the document
 *   idf  = how RARE the word is across all documents (rare = valuable)
 *   the bracket on the bottom = the length penalty (long documents are discounted)
 *
 * A document's score is the sum over the query's words.
 */
export class Bm25Index {
  private readonly termFreqs: Map<string, number>[] = [];
  private readonly docLens: number[] = [];
  private readonly postings = new Map<string, number[]>(); // word -> documents containing it
  private readonly avgLen: number;

  constructor(
    texts: string[],
    private readonly opts: Bm25Options = DEFAULT_BM25,
  ) {
    texts.forEach((text, i) => {
      const tokens = tokenize(text);
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      this.termFreqs.push(tf);
      this.docLens.push(tokens.length);
      for (const t of tf.keys()) {
        const list = this.postings.get(t);
        if (list) list.push(i);
        else this.postings.set(t, [i]);
      }
    });
    this.avgLen = this.docLens.reduce((a, b) => a + b, 0) / Math.max(1, texts.length);
  }

  get size(): number {
    return this.docLens.length;
  }

  /** Rare words score high. The "+1" keeps the value positive even for very common words. */
  private idf(word: string): number {
    const n = this.postings.get(word)?.length ?? 0;
    return Math.log(1 + (this.size - n + 0.5) / (n + 0.5));
  }

  search(query: string, topK = 10): Scored[] {
    const { k1, b } = this.opts;
    const scores = new Map<number, number>();
    for (const word of new Set(tokenize(query))) {
      const docs = this.postings.get(word);
      if (!docs) continue; // a word no document contains adds nothing
      const idf = this.idf(word);
      for (const d of docs) {
        const tf = this.termFreqs[d].get(word)!;
        const lengthPenalty = 1 - b + (b * this.docLens[d]) / this.avgLen;
        const s = (idf * tf * (k1 + 1)) / (tf + k1 * lengthPenalty);
        scores.set(d, (scores.get(d) ?? 0) + s);
      }
    }
    return [...scores]
      .map(([index, score]) => ({ index, score }))
      .sort((x, y) => y.score - x.score || x.index - y.index) // ties: earlier document first, so runs are repeatable
      .slice(0, topK);
  }
}
