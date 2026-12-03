import { chunkDocument } from "../src/ingest/chunk.js";
import { CORE_SECTIONS, DOCS_ROOT, loadCorpus } from "../src/ingest/corpus.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { groupsOf, isMulti, matchesGold, norm } from "./gold.js";
import { ABSTAIN_QUESTIONS, QUESTIONS, REFERENCE_QUESTIONS } from "./questions.js";

const docs = loadCorpus();
const chunks = docs.flatMap((d) => chunkDocument(d.docId, d.raw));
const words = (s: string) => new Set(norm(s).replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length > 3));
let bad = 0;

console.log("id   split    kind        multi  gold-chunks  overlap  question");
for (const q of QUESTIONS) {
  // Number of chunks matching each unit: the whole question, or each group of a multi-source question.
  const units = isMulti(q) ? groupsOf(q).map((g) => q.gold.filter((x) => x.group === g)) : [q.gold];
  const counts = units.map((golds) => chunks.filter((c) => golds.some((g) => matchesGold(c, g))).length);
  const ok = counts.every((n) => n >= 1 && n <= 3); // 0 = wrong label, >3 = label too loose
  if (!ok) bad++;
  const ew = words(q.gold.map((g) => g.evidence).join(" "));
  const overlap = [...words(q.q)].filter((w) => ew.has(w)).length / Math.max(1, words(q.q).size);
  console.log(`${q.id}  ${q.split.padEnd(7)}  ${q.kind.padEnd(10)}  ${isMulti(q) ? "yes" : "   "}   ${counts.join("+").padStart(8)}${ok ? "   " : " ✗ "}  ${overlap.toFixed(2)}     ${q.q.slice(0, 58)}`);
}
const by = (f: (q: (typeof QUESTIONS)[number]) => string) =>
  JSON.stringify(Object.entries(QUESTIONS.reduce<Record<string, number>>((m, q) => ((m[f(q)] = (m[f(q)] ?? 0) + 1), m), {})));
console.log(`\nscored questions: ${QUESTIONS.length}  split: ${by((q) => q.split)}  kind: ${by((q) => q.kind)}  multi-source: ${QUESTIONS.filter(isMulti).length}`);

// ABSTENTION: prove the library really contains no answer.
console.log("\nAbstention questions (answer must be ABSENT from the core library):");
const allText = norm(chunks.map((c) => c.text).join(" "));
for (const a of ABSTAIN_QUESTIONS) {
  const found = a.absentTerms.filter((t) => allText.includes(norm(t)));
  if (found.length) bad++;
  console.log(`  ${a.id} ${found.length ? "✗ FOUND " + JSON.stringify(found) : "✓ absent: " + JSON.stringify(a.absentTerms)}  ${a.q.slice(0, 50)}`);
}

// REFERENCE: gold lives outside the core corpus; check it exists in the full docs.
console.log(`\nNeeds-reference questions (core sections are ${CORE_SECTIONS.join(", ")}):`);
for (const r of REFERENCE_QUESTIONS) {
  for (const g of r.gold) {
    const raw = readFileSync(join(DOCS_ROOT, g.doc), "utf8");
    const n = chunkDocument(g.doc, raw).filter((c) => matchesGold(c, g)).length;
    const inCore = CORE_SECTIONS.some((s) => g.doc.startsWith(s + "/"));
    if (n < 1 || inCore) bad++;
    console.log(`  ${r.id} ${n >= 1 ? "✓" : "✗"} ${n} chunk(s) match; in core corpus: ${inCore ? "YES (should be no)" : "no (as intended)"}  ${r.q.slice(0, 50)}`);
  }
}
console.log(bad ? `\n${bad} problem(s) - fix the labels.` : "\nAll labels check out.");
process.exit(bad ? 1 : 0);
