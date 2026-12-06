import { describe, expect, it } from "vitest";
import { justifyLines } from "./justify";

// Monospace stand-in for canvas text measurement: 10px per character.
const measure = (s: string) => s.length * 10;
const FONT = 16;
// Lines may shrink their spaces and letters a little to fit.
const SLACK = 0.25 * 10 + 0.03 * FONT;

const TEXT =
  "Typography is the craft of endowing human language with a durable visual form, and thus with an independent existence. Its heartwood is calligraphy.";

describe("justifyLines", () => {
  it("returns nothing for empty text or no width", () => {
    expect(justifyLines("", 300, 0, FONT, measure)).toEqual([]);
    expect(justifyLines("   ", 300, 0, FONT, measure)).toEqual([]);
    expect(justifyLines(TEXT, 0, 0, FONT, measure)).toEqual([]);
  });

  it("covers the text in order, mapping each line back to its range", () => {
    const joined = TEXT.split(/\s+/).join(" ");
    const lines = justifyLines(TEXT, 300, 40, FONT, measure);
    expect(lines.length).toBeGreaterThan(2);
    expect(lines[0].from).toBe(0);
    expect(lines.at(-1)!.to).toBe(joined.length);
    expect(lines.filter((l) => l.last)).toHaveLength(1);
    expect(lines.at(-1)!.last).toBe(true);
    lines.forEach((line, i) => {
      // The line's text is its range, plus a hyphen if it breaks a word.
      const range = joined.slice(line.from, line.to);
      expect(line.text.replace(/-$/, "")).toBe(range);
      if (i > 0) expect(line.from).toBeGreaterThanOrEqual(lines[i - 1].to);
    });
  });

  it("keeps every line within the column", () => {
    const lines = justifyLines(TEXT, 300, 40, FONT, measure);
    lines.forEach((line, i) => {
      const width = 300 - (i === 0 ? 40 : 0);
      const gaps = line.text.split(" ").length - 1;
      expect(measure(line.text)).toBeLessThanOrEqual(width + gaps * SLACK + line.text.length * 0.03 * FONT);
    });
  });

  it("only hyphenates with at least 2 letters before and 3 after the break", () => {
    const joined = TEXT.split(/\s+/).join(" ");
    for (const line of justifyLines(TEXT, 200, 0, FONT, measure)) {
      if (!line.text.endsWith("-")) continue;
      const before = line.text.slice(0, -1).split(" ").pop()!;
      const word = joined.slice(line.to - before.length).split(" ")[0];
      expect(before.length).toBeGreaterThanOrEqual(2);
      expect(word.length - before.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("hyphenates a long word across lines without losing letters", () => {
    const text = "a Pneumonoultramicroscopic b";
    const lines = justifyLines(text, 50, 0, FONT, measure);
    expect(lines.map((l) => l.text.replace(/-$/, "")).join("")).toBe(text.replace(/ /g, ""));
    expect(lines.at(-1)!.to).toBe(text.length);
  });

  it("still places a word that is wider than the column and can't be hyphenated", () => {
    const text = "a 1234567890 b";
    const lines = justifyLines(text, 50, 0, FONT, measure);
    expect(lines.map((l) => l.text)).toContain("1234567890");
    expect(lines.at(-1)!.to).toBe(text.length);
  });
});
