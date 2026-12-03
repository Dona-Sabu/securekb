import { describe, expect, it } from "vitest";
import { chunkDocument, DEFAULT_OPTIONS } from "./chunk.js";
import { cleanDoc } from "./clean.js";

describe("cleanDoc", () => {
  it("keeps the title, drops front matter, comments and shortcodes", () => {
    const raw = [
      "---", "title: Pods", "weight: 10", "---",
      "<!-- overview -->",
      'A Pod has {{< glossary_tooltip text="containers" term_id="container" >}}.',
      "{{< note >}}", "Keep this note text.", "{{< /note >}}",
    ].join("\n");
    const { title, body } = cleanDoc(raw);
    expect(title).toBe("Pods");
    expect(body).toContain("A Pod has containers.");
    expect(body).toContain("Keep this note text.");
    expect(body).not.toMatch(/weight|overview|\{\{/);
  });
});

describe("chunkDocument", () => {
  const doc = [
    "---", "title: Pods", "---",
    "## Lifecycle", "", "Pods are ephemeral. ".repeat(10),
    "", "```yaml", "apiVersion: v1", "", "kind: Pod", "```", "",
    "## Networking", "", "| Port | Use |", "|---|---|", "| 80 | web |", "",
  ].join("\n");

  it("splits at headings and writes the heading path into the searchable text", () => {
    const chunks = chunkDocument("concepts/pods.md", doc);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].contextualText.startsWith("Pods > Lifecycle")).toBe(true);
    expect(chunks.some((c) => c.sectionPath.includes("Networking"))).toBe(true);
  });

  it("never cuts a code block or a table, even with a blank line inside", () => {
    const chunks = chunkDocument("concepts/pods.md", doc, { ...DEFAULT_OPTIONS, maxTokens: 20, overlapTokens: 0 });
    const code = chunks.find((c) => c.text.includes("apiVersion: v1"))!;
    expect(code.text).toContain("kind: Pod");
    const table = chunks.find((c) => c.text.includes("| Port | Use |"))!;
    expect(table.text).toContain("| 80 | web |");
  });

  it("gives stable ids and a content hash", () => {
    const a = chunkDocument("concepts/pods.md", doc);
    const b = chunkDocument("concepts/pods.md", doc);
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
    expect(a[0].docHash).toBe(b[0].docHash);
    expect(chunkDocument("concepts/pods.md", doc + "x")[0].docHash).not.toBe(a[0].docHash);
  });

  it("does not drop deeper headings that sit under a chunk", () => {
    const text = ["## A", "", "intro text that is long enough here", "", "#### Deep", "", "deep text that is long enough here"].join("\n");
    const joined = chunkDocument("x/y.md", text).map((c) => c.text).join("\n");
    expect(joined).toContain("#### Deep");
  });
});
