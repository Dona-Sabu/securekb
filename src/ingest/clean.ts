/**
 * Step 1 of ingestion: turn a raw Kubernetes docs file into clean text.
 *
 * Kubernetes docs are written for the Hugo website generator, so each file has
 * website-only noise (front matter, template tags, HTML comments). A search
 * index should only contain words a human would read.
 */
export interface CleanDoc {
  title: string;
  body: string;
}

export function cleanDoc(raw: string): CleanDoc {
  let body = raw.replace(/\r\n/g, "\n");
  let title = "";

  // 1. Front matter: the "---" block at the top. Keep the title, drop the rest.
  const frontMatter = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (frontMatter) {
    const titleLine = frontMatter[1].match(/^title:\s*(.+)$/m);
    if (titleLine) title = titleLine[1].trim().replace(/^["']|["']$/g, "");
    body = body.slice(frontMatter[0].length);
  }

  // 2. HTML comments such as <!-- overview -->.
  body = body.replace(/<!--[\s\S]*?-->/g, "");

  // 3. Shortcodes that wrap a visible word: {{< glossary_tooltip text="containers" ... >}}
  //    become just "containers".
  body = body.replace(/\{\{[<%]\s*[^>%}]*?\btext="([^"]*)"[^>%}]*?[>%]\}\}/g, "$1");

  // 4. Any other shortcode ({{< note >}}, {{< /note >}}, {{< codenew ... >}}) is removed.
  //    Text between paired tags such as note/caution stays.
  body = body.replace(/\{\{[<%][\s\S]*?[>%]\}\}/g, "");

  body = body.replace(/\n{3,}/g, "\n\n").trim();
  return { title, body };
}
