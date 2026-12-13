import { expect, test } from "@playwright/test";
import { projectPath, projects } from "./content";

// What crawlers get: the prerendered HTML, before any JavaScript runs.
const pages = [
  { path: "/about", file: "about" },
  { path: "/list", file: "list" },
  ...projects.map((p) => ({ path: projectPath(p.slug), file: p.title })),
];

for (const { path } of pages) {
  test(`${path} is prerendered with its own title and canonical`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toContain(`<link rel="canonical" href="https://juliaschaeffler.com${path === "/" ? "/" : path}`);
    expect(html).toContain('property="og:image"');
  });
}

// The tab title is always the site's name; the share preview (og:title)
// names the project.
test("project pages keep the site's tab title and name the project in og:title", async ({ request }) => {
  for (const p of projects) {
    const html = await (await request.get(projectPath(p.slug))).text();
    expect(html.match(/<title>([^<]*)<\/title>/)?.[1], p.file).toBe("julia schäffler");
    const ogTitle = html.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? "";
    expect(ogTitle, p.file).toContain(p.title.replace(/&/g, "&amp;"));
  }
});

test("sitemap lists every project and robots points at it", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const p of projects) expect(sitemap, p.file).toContain(projectPath(p.slug));
  expect(await (await request.get("/robots.txt")).text()).toContain("sitemap.xml");
});
