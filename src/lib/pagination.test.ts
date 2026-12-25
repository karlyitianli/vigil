import { describe, expect, it } from "vitest";

import { pageWindow } from "@/lib/pagination";

describe("pageWindow", () => {
  it("shows every page when the total is small", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("compacts the start of a long page list", () => {
    expect(pageWindow(1, 33)).toEqual([1, 2, 3, "ellipsis", 33]);
    expect(pageWindow(3, 33)).toEqual([1, 2, 3, "ellipsis", 33]);
  });

  it("shows first, neighbors, current, and last in the middle", () => {
    expect(pageWindow(16, 33)).toEqual([
      1,
      "ellipsis",
      15,
      16,
      17,
      "ellipsis",
      33,
    ]);
  });

  it("compacts the end of a long page list", () => {
    expect(pageWindow(31, 33)).toEqual([1, "ellipsis", 31, 32, 33]);
    expect(pageWindow(33, 33)).toEqual([1, "ellipsis", 31, 32, 33]);
  });

  it("clamps out-of-range input", () => {
    expect(pageWindow(0, 33)).toEqual([1, 2, 3, "ellipsis", 33]);
    expect(pageWindow(99, 33)).toEqual([1, "ellipsis", 31, 32, 33]);
    expect(pageWindow(1, 0)).toEqual([1]);
  });
});
