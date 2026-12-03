import { chunkDocument, DEFAULT_OPTIONS } from "./chunk.js";
import { loadCorpus } from "./corpus.js";

const docs = loadCorpus();
const chunks = docs.flatMap((d) => chunkDocument(d.docId, d.raw, DEFAULT_OPTIONS));
const sizes = chunks.map((c) => c.tokens).sort((a, b) => a - b);
const pct = (p: number) => sizes[Math.min(sizes.length - 1, Math.floor((sizes.length * p) / 100))];

console.log(`options: ${JSON.stringify(DEFAULT_OPTIONS)}`);
console.log(`documents: ${docs.length}`);
console.log(`chunks:    ${chunks.length}`);
console.log(`tokens/chunk (estimated): min ${sizes[0]}  median ${pct(50)}  p90 ${pct(90)}  max ${sizes[sizes.length - 1]}`);
const over = chunks.filter((c) => c.tokens > DEFAULT_OPTIONS.maxTokens).length;
console.log(`chunks over maxTokens (whole code blocks/tables): ${over}`);
const bySection = new Map<string, number>();
for (const c of chunks) bySection.set(c.section, (bySection.get(c.section) ?? 0) + 1);
console.log(`chunks per section: ${JSON.stringify(Object.fromEntries(bySection))}`);
