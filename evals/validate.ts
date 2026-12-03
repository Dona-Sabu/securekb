import { chunkDocument } from "../src/ingest/chunk.js";
import { loadCorpus } from "../src/ingest/corpus.js";
import { norm, isHit, matchesGold } from "./gold.js";
import { QUESTIONS } from "./questions.js";

const docs = loadCorpus();
const chunks = docs.flatMap((d) => chunkDocument(d.docId, d.raw));
const words = (s: string) => new Set(norm(s).replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length > 3));

let bad = 0;
console.log("id   split    kind        gold-chunks  other-doc-matches  overlap  question");
for (const q of QUESTIONS) {
  const goldChunks = chunks.filter((c) => isHit(c, q));
  const others = chunks.filter((c) => !isHit(c, q) && q.gold.some((g) => norm(c.contextualText).includes(norm(g.evidence)))).length;
  const qw = words(q.q);
  const ew = words(q.gold.map((g) => g.evidence).join(" "));
  const overlap = [...qw].filter((w) => ew.has(w)).length / Math.max(1, qw.size);
  const missingDoc = q.gold.filter((g) => !docs.some((d) => d.docId === g.doc)).map((g) => g.doc);
  if (goldChunks.length === 0 || goldChunks.length > 3) bad++; // 0 = wrong label, >3 = label too loose
  console.log(
    `${q.id}  ${q.split.padEnd(7)}  ${q.kind.padEnd(10)}  ${String(goldChunks.length).padStart(5)}${goldChunks.length === 0 ? " ✗" : "  "}      ${String(others).padStart(6)}            ${overlap.toFixed(2)}     ${q.q.slice(0, 60)}${missingDoc.length ? "  MISSING DOC " + missingDoc : ""}`,
  );
}
const by = (f: (q: (typeof QUESTIONS)[number]) => string) =>
  Object.entries(QUESTIONS.reduce<Record<string, number>>((m, q) => ((m[f(q)] = (m[f(q)] ?? 0) + 1), m), {}));
console.log(`\nquestions: ${QUESTIONS.length}  by split: ${JSON.stringify(by((q) => q.split))}  by kind: ${JSON.stringify(by((q) => q.kind))}`);
console.log(bad ? `\n${bad} question(s) have 0 or more than 3 matching chunks - fix the gold label.` : "\nAll gold labels match at least one chunk.");
process.exit(bad ? 1 : 0);
