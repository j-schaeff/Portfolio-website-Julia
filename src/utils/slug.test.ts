import { describe, expect, it } from "vitest";
import { slugFromPath } from "./slug";

describe("slugFromPath", () => {
  it("lowercases and hyphenates a filename", () => {
    expect(slugFromPath("content/projects/An evening of Poetry.md")).toBe("an-evening-of-poetry");
  });

  it("uses only the last path segment", () => {
    expect(slugFromPath("/content/projects/Bread Scape.md")).toBe("bread-scape");
    expect(slugFromPath("Bread Scape.md")).toBe("bread-scape");
  });

  it("turns punctuation and non-ASCII letters into single hyphens", () => {
    expect(slugFromPath("room&Board.md")).toBe("room-board");
    expect(slugFromPath("Kräuter Kult.md")).toBe("kr-uter-kult");
  });

  it("collapses runs of separators into one hyphen", () => {
    expect(slugFromPath("Taste -- the  Gap.md")).toBe("taste-the-gap");
    expect(slugFromPath("A & B.md")).toBe("a-b");
  });

  it("trims leading and trailing separators", () => {
    expect(slugFromPath("  --Spring!! .md")).toBe("spring");
    expect(slugFromPath("modeklasse-26.MD")).toBe("modeklasse-26");
  });
});
