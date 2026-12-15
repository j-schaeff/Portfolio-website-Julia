// Checks that the live site serves every file of a build, byte for byte in
// length. GitHub Pages can report a deploy as successful while serving part of
// it as empty files (it happened on 2026-12-13: index.html, the main script
// and ~200 images came back as 200 with 0 bytes). The build and the browser
// tests only see dist/, so this runs after the deploy, against the real site.
//
//   node scripts/verify-deploy.mjs [dir]   (default: dist)
//
// SITE_URL overrides the origin (as in vite.config.ts). VERIFY_ATTEMPTS and
// VERIFY_WAIT_MS set how often, and how far apart, a failing check is retried
// before giving up, to allow for the CDN catching up after a deploy.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CONCURRENCY = 8;

export function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push({ rel: path.relative(dir, full).split(path.sep).join("/"), size: fs.statSync(full).size });
    }
  };
  walk(dir);
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

// Upload names can hold spaces, "©" or a narrow no-break space.
export function fileUrl(site, rel) {
  return site.replace(/\/$/, "") + "/" + rel.split("/").map(encodeURIComponent).join("/");
}

async function check(site, files) {
  const bad = [];
  const queue = [...files];
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const url = fileUrl(site, file.rel);
      try {
        // identity: the length must be the file's own, not a compressed one.
        const res = await fetch(url, { method: "HEAD", headers: { "accept-encoding": "identity" } });
        const length = Number(res.headers.get("content-length") ?? NaN);
        if (res.status !== 200 || length !== file.size) {
          bad.push(`${file.rel}: status ${res.status}, ${length} bytes live, ${file.size} built`);
        }
      } catch (err) {
        bad.push(`${file.rel}: ${err.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return bad.sort();
}

async function main() {
  const dir = path.resolve(process.argv[2] ?? "dist");
  const site = process.env.SITE_URL || "https://juliaschaeffler.com";
  const attempts = Number(process.env.VERIFY_ATTEMPTS) || 1;
  const wait = Number(process.env.VERIFY_WAIT_MS) || 30_000;
  // Empty files in the build itself have nothing to compare.
  const files = listFiles(dir).filter((f) => f.size > 0);

  for (let attempt = 1; ; attempt++) {
    const bad = await check(site, files);
    if (!bad.length) {
      console.log(`All ${files.length} files match on ${site}.`);
      return;
    }
    console.log(`Attempt ${attempt}/${attempts}: ${bad.length} of ${files.length} files differ on ${site}.`);
    if (attempt >= attempts) {
      for (const line of bad) console.log("  " + line);
      console.log("Re-run the deploy job to publish the site again.");
      process.exitCode = 1;
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
