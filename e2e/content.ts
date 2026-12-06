import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { slugFromPath } from "../src/utils/slug";

// The projects as the tests expect to find them, read straight from the
// Markdown (src/data/projects.ts needs Vite's virtual:content).
export interface ContentProject {
  file: string;
  slug: string;
  title: string;
  description: string;
}

const DIR = "content/projects";

export const projects: ContentProject[] = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith(".md"))
  .map((file) => {
    const { data } = matter(fs.readFileSync(path.join(DIR, file), "utf8"));
    return {
      file,
      slug: slugFromPath(file.normalize("NFC")),
      title: String(data.title ?? "Untitled"),
      description: String(data.description ?? ""),
    };
  });

// A project with a description, for checks that need one.
export const sample = projects.find((p) => p.description.trim()) ?? projects[0];

export const projectPath = (slug: string) => `/project/${encodeURIComponent(slug)}`;
