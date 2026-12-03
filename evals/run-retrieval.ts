import { chunkDocument } from "../src/ingest/chunk.js";
import { loadCorpus } from "../src/ingest/corpus.js";
import { Bm25Index } from "../src/retrieve/bm25.js";
import { firstHitRank, isMulti } from "./gold.js";
import { QUESTIONS, type Question } from "./questions.js";

/**
 * Score a retriever on the test set.
 *
 * recall@k : did a correct chunk appear in the top k?   (1 or 0 per question, then averaged)
 * MRR      : 1 / rank of the first correct chunk (0 if not in top 10). Rewards ranking it higher.
 *
 * GUARD RAIL: by default only the DEV questions are scored. The held-out questions are
 * for one final run, after all choices are made. Pass --final to score them.
 */
const FINAL = process.argv.includes("--final");
const questions = QUESTIONS.filter((q) => (FINAL ? q.split === "heldout" : q.split === "dev"));
if (FINAL) console.log("*** FINAL RUN on HELD-OUT questions. Do not tune anything after seeing this. ***\n");

const chunks = loadCorpus().flatMap((d) => chunkDocument(d.docId, d.raw));

export interface Row { q: Question; rank: number | null } // rank of first hit, 1-based
export function evaluate(search: (q: string) => number[]): Row[] {
  return questions.map((q) => {
    const top = search(q.q).slice(0, 10);
    return { q, rank: firstHitRank(top.map((i) => chunks[i]), q) };
  });
}

export function summarize(label: string, rows: Row[]): void {
  const recall = (k: number, rs: Row[]) => rs.filter((r) => r.rank !== null && r.rank <= k).length / Math.max(1, rs.length);
  const mrr = (rs: Row[]) => rs.reduce((s, r) => s + (r.rank ? 1 / r.rank : 0), 0) / Math.max(1, rs.length);
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
  const line = (name: string, rs: Row[]) =>
    `  ${name.padEnd(11)} n=${String(rs.length).padStart(2)}  recall@1 ${pct(recall(1, rs))}  recall@5 ${pct(recall(5, rs))}  recall@10 ${pct(recall(10, rs))}  MRR ${mrr(rs).toFixed(2)}`;
  console.log(`${label}`);
  console.log(line("ALL", rows));
  for (const kind of ["exact", "natural", "paraphrase"] as const) console.log(line(kind, rows.filter((r) => r.q.kind === kind && !isMulti(r.q))));
  const multi = rows.filter((r) => isMulti(r.q));
  if (multi.length) console.log(line("multi-source", multi) + "   (all pages must be in the top k)");
  const misses = rows.filter((r) => r.rank === null || r.rank > 5);
  if (misses.length) console.log(`  not in top 5: ${misses.map((r) => `${r.q.id}(${r.rank ?? "miss"})`).join(" ")}`);
  console.log();
}

// ---- run ----
const searchText = (pick: (c: (typeof chunks)[number]) => string) => {
  const idx = new Bm25Index(chunks.map(pick));
  return (q: string) => idx.search(q, 10).map((s) => s.index);
};
console.log(`chunks: ${chunks.length}   questions scored: ${questions.length} (${FINAL ? "held-out" : "dev"})\n`);
summarize("BM25 on chunk text only (no heading stamp)", evaluate(searchText((c) => c.text)));
summarize("BM25 on heading-stamped text (title > headings + text)", evaluate(searchText((c) => c.contextualText)));
