import { describe, expect, it } from "vitest";
import {
  BASE_HEIGHT,
  clampImageSize,
  detailFillHeight,
  detailFocusHeight,
  FOCUS_HEIGHT,
  gridImageHeight,
  imageHeight,
} from "./imageSize";

describe("clampImageSize", () => {
  it("accepts 1–5 as numbers or strings, rounding", () => {
    expect(clampImageSize(1)).toBe(1);
    expect(clampImageSize("5")).toBe(5);
    expect(clampImageSize("4.4")).toBe(4);
  });

  it("falls back to 3 for anything missing or out of range", () => {
    for (const v of [undefined, null, "", "big", NaN, 0, 6, -2]) expect(clampImageSize(v)).toBe(3);
  });
});

describe("heights", () => {
  it("grow with size, starting at the base height", () => {
    expect(imageHeight(1)).toBe(BASE_HEIGHT);
    const heights = ([1, 2, 3, 4, 5] as const).map(imageHeight);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
  });

  it("cascade on the index from 5 down to 1 and stay there", () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(gridImageHeight)).toEqual(
      [5, 4, 3, 2, 1, 1, 1].map((s) => imageHeight(s as 1 | 2 | 3 | 4 | 5)),
    );
  });

  it("fill the detail strip with the largest image", () => {
    expect(detailFillHeight(4, 4)).toBe("100.00%");
    expect(parseFloat(detailFillHeight(2, 5))).toBeLessThan(100);
  });

  it("share one focus height, narrowed for wide images", () => {
    expect(detailFocusHeight()).toBe(FOCUS_HEIGHT);
    expect(detailFocusHeight(1.5)).toContain("/ 1.5000");
  });
});
