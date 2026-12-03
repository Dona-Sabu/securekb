import type { Chunk } from "../src/ingest/chunk.js";
import type { Gold, Question } from "./questions.js";

/** Lowercase and collapse all whitespace so line wraps in the docs do not matter. */
export const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Is this chunk a correct answer for this one gold label? */
export function matchesGold(chunk: Chunk, gold: Gold): boolean {
  return chunk.docId === gold.doc && norm(chunk.contextualText).includes(norm(gold.evidence));
}

/** Does this chunk match ANY gold label of the question? (single-source check) */
export const isHit = (chunk: Chunk, q: Question): boolean => q.gold.some((g) => matchesGold(chunk, g));

/** A multi-source question has gold labels with `group`s: the answer is split across pages. */
export const isMulti = (q: Question): boolean => q.gold.some((g) => g.group);

export const groupsOf = (q: Question): string[] => [...new Set(q.gold.map((g) => g.group).filter((g): g is string => !!g))];

/**
 * Rank (1-based) at which the question counts as answered, or null if never.
 *  - single-source: the rank of the first matching chunk.
 *  - multi-source: EVERY group must appear somewhere in the list; the question is answered at
 *    the rank where the last group appears. So "rank <= 5" means all groups are in the top 5.
 */
export function firstHitRank(top: Chunk[], q: Question): number | null {
  if (!isMulti(q)) {
    const pos = top.findIndex((c) => isHit(c, q));
    return pos === -1 ? null : pos + 1;
  }
  let worst = 0;
  for (const group of groupsOf(q)) {
    const golds = q.gold.filter((g) => g.group === group);
    const pos = top.findIndex((c) => golds.some((g) => matchesGold(c, g)));
    if (pos === -1) return null;
    worst = Math.max(worst, pos + 1);
  }
  return worst;
}
