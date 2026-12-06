import { describe, expect, it } from "vitest";
import { parseDescription } from "./richText";

// Each link's text, read back through its offsets.
const linked = (md: string) => {
  const { text, links } = parseDescription(md);
  return links.map((l) => [text.slice(l.from, l.to), l.href]);
};

describe("parseDescription", () => {
  it("collapses whitespace and paragraph breaks to single spaces", () => {
    expect(parseDescription("  One\n\ntwo   three \n").text).toBe("One two three");
  });

  it("reduces formatting to its text", () => {
    expect(parseDescription("# Title\n> quote\n- **bold** and _em_ `code`").text).toBe("Title quote bold and em code");
  });

  it("keeps underscores inside words", () => {
    expect(parseDescription("file_name here").text).toBe("file_name here");
  });

  it("keeps links with offsets into the plain text", () => {
    expect(linked("See [the site](https://example.com) and [mail](mailto:a@b.c).")).toEqual([
      ["the site", "https://example.com"],
      ["mail", "mailto:a@b.c"],
    ]);
  });

  it("keeps offsets right after collapsed whitespace and emphasis", () => {
    expect(linked("**Bold**\n\n  text [*x* y](https://e.com/a_(b))")).toEqual([["x y", "https://e.com/a_(b)"]]);
  });

  it("adds https to bare domains", () => {
    expect(linked("[x](example.com/page)")).toEqual([["x", "https://example.com/page"]]);
  });

  it("drops unsafe links but keeps their label", () => {
    const out = parseDescription("[click](javascript:alert(1)) me");
    expect(out.links).toEqual([]);
    expect(out.text).toBe("click me");
  });

  it("supports autolinks", () => {
    expect(linked("Mail <mailto:hi@x.com>")).toEqual([["hi@x.com", "mailto:hi@x.com"]]);
  });

  it("returns empty text for empty input", () => {
    expect(parseDescription("")).toEqual({ text: "", links: [] });
  });
});
