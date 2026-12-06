import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import content from "virtual:content";
import { projects, sortProjects, toImage, toProject } from "./projects";
import { slugFromPath } from "../utils/slug";

const BASE = import.meta.env.BASE_URL;

describe("toImage", () => {
  it("accepts legacy plain-string entries", () => {
    const img = toImage("public/images/a.jpg")!;
    expect(img.src).toBe(`${BASE}images/a.jpg`);
    expect(img).toMatchObject({ isVideo: false, size: 3, focus: 50, start: 0, hideInGrid: false, alt: "" });
    expect(img.thumb).toBe(`${BASE}optimized/a.jpg.thumb.webp`);
  });

  it("prefers videoUrl over video over image", () => {
    const all = { image: "public/images/a.jpg", video: "public/images/b.mp4", videoUrl: "https://www.dropbox.com/s/x/c.mov?dl=0" };
    expect(toImage(all)!.src).toContain("dropbox.com/s/x/c.mov");
    expect(toImage({ image: all.image, video: all.video })!.src).toBe(`${BASE}images/b.mp4`);
    expect(toImage({ image: all.image })!.src).toBe(`${BASE}images/a.jpg`);
  });

  it("treats a videoUrl as video even without an extension, with no local copies", () => {
    const img = toImage({ videoUrl: "https://www.dropbox.com/s/x/clip?dl=0" })!;
    expect(img.isVideo).toBe(true);
    expect(img.src).toContain("raw=1");
    expect(img.thumb).toBe(img.src);
    expect(img.poster).toBeUndefined();
  });

  it("gives uploaded videos video copies and a poster", () => {
    const img = toImage({ video: "public/images/b.mp4" })!;
    expect(img).toMatchObject({
      isVideo: true,
      thumb: `${BASE}optimized/b.mp4.thumb.mp4`,
      full: `${BASE}optimized/b.mp4.opt.mp4`,
      poster: `${BASE}optimized/b.mp4.poster.webp`,
    });
  });

  it("leaves absolute and data sources untouched", () => {
    expect(toImage({ image: "https://cdn.example.com/a.jpg" })!.src).toBe("https://cdn.example.com/a.jpg");
    expect(toImage({ image: "data:image/png;base64,AA" })!.src).toBe("data:image/png;base64,AA");
  });

  it("clamps focus, start and size", () => {
    const img = (e: Record<string, unknown>) => toImage({ image: "public/images/a.jpg", ...e })!;
    expect(img({ focus: 140 }).focus).toBe(100);
    expect(img({ focus: -5 }).focus).toBe(0);
    expect(img({ focus: "abc" }).focus).toBe(50);
    expect(img({ focus: "0" }).focus).toBe(0);
    expect(img({ start: "2.5" }).start).toBe(2.5);
    expect(img({ start: -1 }).start).toBe(0);
    expect(img({ size: "9" }).size).toBe(3);
  });

  it("drops entries without a source", () => {
    expect(toImage({ alt: "nothing" })).toBeNull();
    expect(toImage(null)).toBeNull();
    expect(toImage(42)).toBeNull();
  });
});

describe("toProject", () => {
  it("fills defaults and keeps only valid images", () => {
    const p = toProject("/content/projects/My Work.md", { images: ["public/images/a.jpg", {}, null] });
    expect(p).toMatchObject({ slug: "my-work", title: "Untitled", type: "Uncategorized", year: 0, description: "" });
    expect(p.images).toHaveLength(1);
  });

  it("parses the description's links", () => {
    const p = toProject("x.md", { description: "See [here](https://e.com)" });
    expect(p.description).toBe("See here");
    expect(p.descriptionLinks).toEqual([{ from: 4, to: 8, href: "https://e.com" }]);
  });
});

describe("sortProjects", () => {
  const entries = {
    "/content/projects/a.md": { title: "A", year: 2022 },
    "/content/projects/b.md": { title: "B", year: 2020 },
    "/content/projects/c.md": { title: "C", year: 2020 },
    "/content/projects/Kräuter Kult.md": { title: "Kräuter", year: 2021 },
  };
  const slugs = (order: unknown) => sortProjects(entries, order).map((p) => p.slug);

  it("puts listed projects first, in list order", () => {
    expect(slugs(["content/projects/c.md", "a.md"])).toEqual(["c", "a", "b", "kr-uter-kult"]);
  });

  it("orders unlisted projects by year, then title", () => {
    expect(slugs(null)).toEqual(["b", "c", "kr-uter-kult", "a"]);
    expect(slugs(undefined)).toEqual(["b", "c", "kr-uter-kult", "a"]);
  });

  it("matches decomposed (NFD) filenames", () => {
    expect(slugs(["content/projects/Kräuter Kult.md".normalize("NFD")])[0]).toBe("kr-uter-kult");
  });

  it("ignores deleted, empty and repeated entries", () => {
    expect(slugs(["gone.md", "", null, "a.md", "b.md", "a.md"])).toEqual(["a", "b", "c", "kr-uter-kult"]);
  });
});

// Checks on the real content, so a CMS edit that would break the site fails
// the deploy instead of shipping. Messages name the file to fix.
describe("content", () => {
  it("has projects", () => {
    expect(projects.length).toBeGreaterThan(0);
  });

  it("gives every project a unique slug", () => {
    const seen = new Map<string, string>();
    for (const file of Object.keys(content.projects)) {
      const slug = slugFromPath(file);
      expect(slug, `${file} has no usable slug`).not.toBe("");
      expect(seen.get(slug), `${file} and ${seen.get(slug)} share the URL /project/${slug}`).toBeUndefined();
      seen.set(slug, file);
    }
  });

  it.each(Object.entries(content.projects))("%s has a title and at least one image", (file, fm) => {
    expect(String(fm.title ?? "").trim(), `${file}: missing title`).not.toBe("");
    expect(toProject(file, fm).images.length, `${file}: no images`).toBeGreaterThan(0);
  });

  it("lists only existing projects in content/order.md", () => {
    const slugs = new Set(projects.map((p) => p.slug));
    const order = (content.order?.projects ?? []) as unknown[];
    for (const entry of order) {
      const slug = slugFromPath(String(entry ?? "").normalize("NFC"));
      expect(slugs.has(slug), `content/order.md lists "${entry}", which doesn't exist (renamed or deleted?)`).toBe(true);
    }
  });

  it("references only uploads that exist under public/", () => {
    const missing: string[] = [];
    for (const p of projects) {
      for (const img of p.images) {
        if (!img.src.startsWith(`${BASE}images/`)) continue;
        const file = path.join("public", decodeURI(img.src.slice(BASE.length)));
        if (!fs.existsSync(file) && !fs.existsSync(file.normalize("NFD"))) missing.push(`${p.slug}: ${file}`);
      }
    }
    expect(missing, `missing files:\n${missing.join("\n")}`).toEqual([]);
  });
});
