import { describe, expect, it } from "vitest";
import { splitIntoBatches } from "./batches";

describe("splitIntoBatches", () => {
  it("teilt eine Liste in gleich große Pakete", () => {
    expect(splitIntoBatches([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("behält den Rest im letzten, kleineren Paket", () => {
    expect(splitIntoBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(splitIntoBatches([1], 2)).toEqual([[1]]);
  });
});
