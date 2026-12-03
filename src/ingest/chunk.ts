import { createHash } from "node:crypto";
import { basename } from "node:path";
import { cleanDoc } from "./clean.js";

export interface ChunkOptions {
  /** Target maximum chunk size, in estimated tokens. */
  maxTokens: number;
  /** How much of the previous chunk to repeat at the start of the next one. */
  overlapTokens: number;
  /** Headings up to this level (1 = "#", 3 = "###") start a new chunk. */
  splitDepth: number;
}

export const DEFAULT_OPTIONS: ChunkOptions = {
  maxTokens: 300,
  overlapTokens: 40,
  splitDepth: 3,
};

export interface Chunk {
  id: string; // "<docId>#<n>" - stable so a changed file can replace its own chunks
  docId: string; // path of the source file inside the docs folder
  docHash: string; // fingerprint of the raw file, used later to detect changes
  section: string; // top folder: concepts, tasks, setup, tutorials, ...
  title: string;
  sectionPath: string[]; // headings above this chunk
  text: string; // the chunk itself
  contextualText: string; // "Title > Heading > Heading" + text. This is what we search.
  tokens: number; // ESTIMATE (characters / 4), not an exact tokenizer count
}

/** Rough token estimate. Good enough for sizing; never used for billing. */
export const estimateTokens = (s: string): number => Math.ceil(s.length / 4);

/** A final piece smaller than this is merged into the chunk before it. */
const MIN_TAIL_TOKENS = 15;

type BlockKind = "para" | "code" | "table";
interface Block {
  text: string;
  kind: BlockKind;
}
interface Section {
  path: string[];
  blocks: Block[];
}

/**
 * Walk the document line by line and sort it into sections (split at headings)
 * made of blocks. Code fences and tables are single blocks so they never get cut.
 */
function parseSections(body: string, splitDepth: number): Section[] {
  const lines = body.split("\n");
  const sections: Section[] = [];
  const stack: { level: number; text: string }[] = [];
  let current: Section = { path: [], blocks: [] };
  let para: string[] = [];
  let pendingHeading: string | null = null; // a deeper heading waiting to join its text

  const push = (kind: BlockKind, text: string) => {
    if (pendingHeading !== null) {
      text = `${pendingHeading}\n\n${text}`;
      pendingHeading = null;
    }
    current.blocks.push({ kind, text });
  };
  const flushPara = () => {
    if (para.length) {
      push("para", para.join("\n"));
      para = [];
    }
  };
  const closeSection = () => {
    flushPara();
    if (pendingHeading !== null) push("para", ""); // heading with nothing under it
    sections.push(current);
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Code fence: keep everything up to the closing fence as ONE block.
    const fence = line.match(/^\s*(`{3,}|~{3,})/);
    if (fence) {
      flushPara();
      const marker = fence[1];
      const buf = [line];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(marker)) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) buf.push(lines[i++]);
      push("code", buf.join("\n"));
      continue;
    }

    // Table: consecutive lines starting with "|" are ONE block.
    if (line.trimStart().startsWith("|")) {
      flushPara();
      const buf: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith("|")) buf.push(lines[i++]);
      push("table", buf.join("\n"));
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1].length;
      if (level <= splitDepth) {
        closeSection();
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
        stack.push({ level, text: heading[2] });
        current = { path: stack.map((s) => s.text), blocks: [] };
        pendingHeading = null;
      } else {
        flushPara();
        pendingHeading = line; // stays inside the chunk, glued to the next block
      }
      i++;
      continue;
    }

    if (line.trim() === "") flushPara();
    else para.push(line);
    i++;
  }
  closeSection();
  return sections.filter((s) => s.blocks.some((b) => b.text.trim() !== ""));
}

/** A paragraph bigger than maxTokens is split at sentence ends. Code/tables stay whole. */
function expandOversized(blocks: Block[], maxTokens: number): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    if (b.kind !== "para" || estimateTokens(b.text) <= maxTokens) {
      if (b.text.trim() !== "") out.push(b);
      continue;
    }
    let piece = "";
    for (const sentence of b.text.split(/(?<=[.!?])\s+/)) {
      if (piece && estimateTokens(piece + " " + sentence) > maxTokens) {
        out.push({ kind: "para", text: piece });
        piece = sentence;
      } else {
        piece = piece ? piece + " " + sentence : sentence;
      }
    }
    if (piece) out.push({ kind: "para", text: piece });
  }
  return out;
}

/** Pack blocks into chunks up to maxTokens, repeating a little of the tail as overlap. */
function groupBlocks(blocks: Block[], opts: ChunkOptions): string[] {
  const out: string[] = [];
  let cur: Block[] = [];
  let curTokens = 0;
  const emit = () => out.push(cur.map((b) => b.text).join("\n\n"));

  for (const block of expandOversized(blocks, opts.maxTokens)) {
    const t = estimateTokens(block.text);
    if (cur.length && curTokens + t > opts.maxTokens) {
      emit();
      const carry: Block[] = [];
      let carryTokens = 0;
      for (let k = cur.length - 1; k >= 0; k--) {
        const bt = estimateTokens(cur[k].text);
        if (carryTokens + bt > opts.overlapTokens) break;
        carry.unshift(cur[k]);
        carryTokens += bt;
      }
      cur = carry;
      curTokens = carryTokens;
      if (curTokens + t > opts.maxTokens) {
        cur = [];
        curTokens = 0;
      }
    }
    cur.push(block);
    curTokens += t;
  }
  if (cur.length) emit();

  // A tiny tail (e.g. "This feature works best when:") means nothing alone.
  // Glue it onto the previous chunk instead of leaving it stranded.
  if (out.length > 1 && estimateTokens(out[out.length - 1]) < MIN_TAIL_TOKENS) {
    const tail = out.pop()!;
    out[out.length - 1] += "\n\n" + tail;
  }
  return out;
}

export function chunkDocument(
  docId: string,
  raw: string,
  opts: ChunkOptions = DEFAULT_OPTIONS,
): Chunk[] {
  const { title: frontTitle, body } = cleanDoc(raw);
  const title = frontTitle || basename(docId, ".md");
  const docHash = createHash("sha256").update(raw).digest("hex").slice(0, 16);
  const section = docId.split("/")[0];

  const chunks: Chunk[] = [];
  for (const sec of parseSections(body, opts.splitDepth)) {
    const header = [title, ...sec.path.filter((p) => p !== title)].join(" > ");
    for (const text of groupBlocks(sec.blocks, opts)) {
      if (!/[A-Za-z]{3,}/.test(text)) continue; // no real words, e.g. a lone "---" rule
      if (text.trim().length < 20 && chunks.length > 0) continue; // nothing worth searching for
      chunks.push({
        id: `${docId}#${chunks.length}`,
        docId,
        docHash,
        section,
        title,
        sectionPath: sec.path,
        text,
        contextualText: `${header}\n\n${text}`,
        tokens: estimateTokens(text),
      });
    }
  }
  return chunks;
}
