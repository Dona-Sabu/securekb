import type { Chunk } from "../src/ingest/chunk.js";
import type { Gold, Question } from "./questions.js";

/** Lowercase and collapse all whitespace so line wraps in the docs do not matter. */
export const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Is this chunk a correct answer for this gold label? */
export function matchesGold(chunk: Chunk, gold: Gold): boolean {
  return chunk.docId === gold.doc && norm(chunk.contextualText).includes(norm(gold.evidence));
}

export const isHit = (chunk: Chunk, q: Question): boolean => q.gold.some((g) => matchesGold(chunk, g));
