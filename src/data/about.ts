// content/about.md's frontmatter, parsed at build time (vite/content.ts).
import content from "virtual:content";
import { parseDescription, type TextLink } from "../utils/richText";

export interface AboutLink {
  label: string;
  url: string;
}

export interface About {
  // Always three columns, each a list of paragraphs (blank-line separated in
  // the CMS text field). A blank column stays empty to hold its place.
  columns: string[][];
  // Under the bio in column 1, set small like the legal text.
  education: string[];
  // One more entry after the education ("Then & now"): a CMS rich-text
  // field, kept to plain text + link offsets like a project description.
  // Absent when either part is left empty.
  work?: { heading: string; text: string; links: TextLink[] };
  links: AboutLink[];
}

function toParagraphs(text: unknown): string[] {
  return String(text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

// A bare email address entered in the CMS would otherwise become a relative
// link to a page that doesn't exist; give it the mailto: it was meant to have.
function toHref(url: string): string {
  return /^[^\s@:/]+@[^\s@/]+\.[^\s@/]+$/.test(url) ? `mailto:${url}` : url;
}

function toWork(heading: unknown, body: unknown): About["work"] {
  const title = String(heading ?? "").trim();
  const { text, links } = parseDescription(String(body ?? ""));
  return title && text ? { heading: title, text, links } : undefined;
}

function toAbout(fm: Record<string, unknown>): About {
  const links = Array.isArray(fm.links) ? fm.links : [];

  return {
    columns: [fm.bio, fm.column2, fm.column3].map(toParagraphs),
    education: toParagraphs(fm.education),
    work: toWork(fm.workHeading, fm.work),
    links: links
      .map((entry) => {
        const e = (entry ?? {}) as Record<string, unknown>;
        return { label: String(e.label ?? ""), url: toHref(String(e.url ?? "").trim()) };
      })
      .filter((link) => link.label && link.url),
  };
}

export const about: About = toAbout(content.about);
