import { describe, expect, it } from "vitest";
import { dropboxDirect, isVideo, optimizedSrc } from "./media";

const BASE = import.meta.env.BASE_URL;

describe("isVideo", () => {
  it("recognises video extensions, case-insensitively", () => {
    for (const src of ["a.mp4", "a.MOV", "a.webm", "a.m4v", "a.ogv"]) expect(isVideo(src)).toBe(true);
  });

  it("allows a trailing query string or hash", () => {
    expect(isVideo("https://www.dropbox.com/s/x/clip.mp4?raw=1")).toBe(true);
    expect(isVideo("/images/clip.mp4#t=2")).toBe(true);
  });

  it("rejects images and look-alikes", () => {
    for (const src of ["a.jpg", "a.webp", "a.mp4.jpg", "mp4", "a.mp3"]) expect(isVideo(src)).toBe(false);
  });
});

describe("dropboxDirect", () => {
  it("swaps dl=0 for raw=1 and keeps the other params", () => {
    const out = new URL(dropboxDirect("https://www.dropbox.com/scl/fi/abc/clip.mp4?rlkey=xyz&dl=0"));
    expect(out.searchParams.get("raw")).toBe("1");
    expect(out.searchParams.has("dl")).toBe(false);
    expect(out.searchParams.get("rlkey")).toBe("xyz");
  });

  it("handles bare dropbox.com and subdomains", () => {
    expect(dropboxDirect("https://dropbox.com/s/a/b.mp4")).toContain("raw=1");
    expect(dropboxDirect("https://dl.dropbox.com/s/a/b.mp4")).toContain("raw=1");
  });

  it("leaves other hosts and malformed URLs alone", () => {
    expect(dropboxDirect("https://cdn.example.com/b.mp4?dl=0")).toBe("https://cdn.example.com/b.mp4?dl=0");
    expect(dropboxDirect("https://notdropbox.com/b.mp4")).toBe("https://notdropbox.com/b.mp4");
    expect(dropboxDirect("not a url")).toBe("not a url");
  });
});

describe("optimizedSrc", () => {
  it("points local uploads at their web-sized copy", () => {
    expect(optimizedSrc(`${BASE}images/x/photo.JPG`, "thumb.webp")).toBe(`${BASE}optimized/x/photo.JPG.thumb.webp`);
    expect(optimizedSrc(`${BASE}images/clip.mov`, "opt.mp4")).toBe(`${BASE}optimized/clip.mov.opt.mp4`);
  });

  it("returns external sources, SVGs and unknown types unchanged", () => {
    expect(optimizedSrc("https://example.com/images/a.jpg", "full.webp")).toBe("https://example.com/images/a.jpg");
    expect(optimizedSrc(`${BASE}images/logo.svg`, "full.webp")).toBe(`${BASE}images/logo.svg`);
    expect(optimizedSrc(`${BASE}images/doc.pdf`, "full.webp")).toBe(`${BASE}images/doc.pdf`);
    expect(optimizedSrc(`${BASE}other/a.jpg`, "full.webp")).toBe(`${BASE}other/a.jpg`);
  });
});
