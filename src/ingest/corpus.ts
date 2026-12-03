import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The "core" sections. `reference/` (1,201 mostly auto-generated pages) is an experiment for later. */
export const CORE_SECTIONS = ["concepts", "tasks", "setup", "tutorials"];

export const DOCS_ROOT = "data/raw/k8s-website/content/en/docs";

export interface RawDoc {
  docId: string;
  raw: string;
}

export function loadCorpus(root = DOCS_ROOT, sections = CORE_SECTIONS): RawDoc[] {
  const docs: RawDoc[] = [];
  for (const section of sections) {
    for (const rel of readdirSync(join(root, section), { recursive: true }) as string[]) {
      if (!rel.endsWith(".md")) continue;
      const docId = `${section}/${rel}`.split("\\").join("/");
      docs.push({ docId, raw: readFileSync(join(root, docId), "utf8") });
    }
  }
  return docs.sort((a, b) => a.docId.localeCompare(b.docId));
}
