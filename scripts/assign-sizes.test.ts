import { describe, expect, it } from "vitest";
import { assignSizes, parseSize, resolveRhythm } from "./assign-sizes.mjs";

const md = (images: string) => `---
title: Test
images:
${images}
---
`;

describe("parseSize", () => {
  it("reads 1–5, quoted or not", () => {
    expect(parseSize("4")).toBe(4);
    expect(parseSize('"2"')).toBe(2);
    expect(parseSize(5)).toBe(5);
  });

  it("returns null for anything else", () => {
    for (const v of [undefined, null, "", "0", "6", "2.5", "x"]) expect(parseSize(v)).toBeNull();
  });
});

describe("resolveRhythm", () => {
  it("keeps existing sizes and fills the gaps from 2–5", () => {
    const out = resolveRhythm("seed", [1, null, null, 5, null]);
    expect(out[0]).toBe(1);
    expect(out[3]).toBe(5);
    for (const i of [1, 2, 4]) expect([2, 3, 4, 5]).toContain(out[i]);
  });

  it("never gives neighbours the same size", () => {
    for (const seed of ["a", "bread-scape", "spring", "x".repeat(20)]) {
      const out = resolveRhythm(seed, Array(12).fill(null));
      out.slice(1).forEach((s: number, i: number) => expect(s).not.toBe(out[i]));
    }
  });

  it("is deterministic per slug", () => {
    const sizes = Array(8).fill(null);
    expect(resolveRhythm("spring", sizes)).toEqual(resolveRhythm("spring", sizes));
  });
});

describe("assignSizes", () => {
  it("returns null when every image already has a size", () => {
    expect(assignSizes("a.md", md('  - image: public/images/a.jpg\n    size: "4"'))).toBeNull();
  });

  it("writes missing sizes and leaves the rest of the file untouched", () => {
    const raw = md(
      '  - image: public/images/a.jpg\n    size: "4"\n  - image: public/images/b.jpg\n  - image: public/images/c.jpg\n    size: ""',
    );
    const out: string = assignSizes("Some Project.md", raw)!;
    const lines = out.split("\n");
    expect(lines.filter((l) => /^ {4}size: "[1-5]"$/.test(l))).toHaveLength(3);
    expect(out).toContain('  - image: public/images/a.jpg\n    size: "4"');
    expect(out.startsWith("---\ntitle: Test\nimages:\n")).toBe(true);
    // Running it again changes nothing.
    expect(assignSizes("Some Project.md", out)).toBeNull();
  });

  it("skips legacy string entries and entries without a source", () => {
    const raw = md('  - public/images/legacy.jpg\n  - alt: empty\n  - image: public/images/b.jpg\n    size: "2"');
    expect(assignSizes("a.md", raw)).toBeNull();
  });
});
