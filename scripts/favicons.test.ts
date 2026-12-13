import fs from "node:fs";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { ico, sourceFile, withDarkMode } from "./favicons.mjs";

describe("favicon settings (content/site.md)", () => {
  // A broken upload path would quietly fall back to the default icon; fail
  // the deploy instead, so the CMS edit gets fixed.
  it("names an svg or png upload that exists", () => {
    const { favicon } = matter(fs.readFileSync("content/site.md", "utf8")).data;
    expect(sourceFile(favicon), `content/site.md: favicon "${favicon}" not found under public/`).not.toBeNull();
    expect(String(favicon).toLowerCase()).toMatch(/\.(svg|png)$/);
  });
});

describe("withDarkMode", () => {
  it("adds the dark-mode style right inside the svg element", () => {
    const out = withDarkMode('<?xml version="1.0"?><svg viewBox="0 0 1 1"><path d="M0 0"/></svg>');
    expect(out).toMatch(/^<\?xml version="1.0"\?><svg viewBox="0 0 1 1"><style>@media \(prefers-color-scheme: dark\)/);
    expect(out).toContain('<path d="M0 0"/></svg>');
  });
});

describe("ico", () => {
  it("writes a directory entry per image, pointing at its data", () => {
    const a = Buffer.from("aaaa");
    const b = Buffer.from("bbbbbb");
    const out = ico([
      { size: 16, data: a },
      { size: 32, data: b },
    ]);
    expect(out.readUInt16LE(2)).toBe(1);
    expect(out.readUInt16LE(4)).toBe(2);
    expect(out.readUInt8(6)).toBe(16);
    expect(out.readUInt32LE(6 + 8)).toBe(4);
    expect(out.readUInt32LE(6 + 12)).toBe(38);
    expect(out.readUInt32LE(22 + 12)).toBe(42);
    expect(out.subarray(42).toString()).toBe("bbbbbb");
  });
});
