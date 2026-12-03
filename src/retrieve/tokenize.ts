/**
 * Turn text into search words ("tokens").
 *
 * Rules, kept deliberately simple so they are easy to explain:
 *  - lowercase everything
 *  - split on anything that is not a letter or digit
 *  - keep identifiers whole: "ttlSecondsAfterFinished" becomes "ttlsecondsafterfinished"
 *    (we do NOT split camelCase, so an exact field name matches only itself)
 * No stop-word list and no stemming: BM25's rare-word weighting already shrinks the
 * influence of words like "the". We can test those as experiments later.
 */
export function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 0);
}
