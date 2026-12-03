import { describe, expect, it } from "vitest";
import { Bm25Index } from "./bm25.js";
import { tokenize } from "./tokenize.js";

describe("tokenize", () => {
  it("lowercases, splits on punctuation, keeps identifiers whole", () => {
    expect(tokenize("Set .spec.ttlSecondsAfterFinished = 100!")).toEqual(["set", "spec", "ttlsecondsafterfinished", "100"]);
    expect(tokenize("--cri-socket")).toEqual(["cri", "socket"]);
  });
});

describe("Bm25Index", () => {
  const docs = [
    "pods are the smallest deployable units",
    "a rare word zebra appears here",
    "pods pods pods pods pods pods",
    "nothing relevant at all",
  ];
  const idx = new Bm25Index(docs);

  it("ranks the document that contains the rare word first", () => {
    expect(idx.search("zebra")[0].index).toBe(1);
  });
  it("returns nothing for words that no document contains", () => {
    expect(idx.search("kubernetes")).toEqual([]);
  });
  it("one mention of a rare word beats one mention of a common word (same length)", () => {
    // "pods" is in 3 of 4 docs, "zebra" in 1 of 4. Both docs below are 4 words long.
    const fair = new Bm25Index(["pods a b c", "zebra a b c", "pods d e f", "pods g h i"]);
    expect(fair.search("pods zebra")[0].index).toBe(1);
  });
  it("repeating a word has diminishing returns (saturation)", () => {
    const one = new Bm25Index(["pods x", "other"]).search("pods")[0].score;
    const six = new Bm25Index(["pods pods pods pods pods pods", "other"]).search("pods")[0].score;
    expect(six).toBeGreaterThan(one);
    expect(six).toBeLessThan(one * 6);
  });
  it("is repeatable: same query, same order", () => {
    expect(idx.search("pods")).toEqual(idx.search("pods"));
  });
});
