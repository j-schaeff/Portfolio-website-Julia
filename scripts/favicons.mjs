// Makes every favicon file from the one uploaded in Pages CMS ("Site
// settings" → Favicon, stored in content/site.md). Runs before `npm run dev`
// and `npm run build`, like optimize-media.mjs; the output lands in public/
// (gitignored) and index.html links it:
//
//   favicon.svg           the tab icon in Chrome, Firefox, Edge, newer Safari.
//                         An svg upload is used as is, plus (with
//                         faviconDarkMode) a style that turns it light when the
//                         browser is in dark mode; a png upload is wrapped in
//                         an svg so the link never 404s.
//   favicon.ico           16/32/48px, for browsers without svg favicons
//   apple-touch-icon.png  180px on white, the iOS home screen
//   icon-512.png          512px on white, Android (via site.webmanifest)
//   site.webmanifest      names the two home-screen icons
//
// vite/content.ts hashes these files into the ?v= of index.html's links, so a
// new upload isn't hidden behind a browser's cached icon.
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import sharp from "sharp";

const SETTINGS = "content/site.md";
const OUT = "public";
// Used when the settings name no upload (or a missing one).
const FALLBACK = "public/images/uploads/favicon.svg";
// The site's --fg colour in dark mode (src/styles/variables.css).
const DARK_FG = "#f2f2f2";
const SITE_NAME = "julia schäffler";

function settings() {
  try {
    return matter(fs.readFileSync(SETTINGS, "utf8")).data;
  } catch {
    return {};
  }
}

// "/images/uploads/x.svg" (as Pages CMS stores it) → "public/images/uploads/x.svg".
export function sourceFile(stored) {
  const value = String(stored ?? "").trim();
  if (!value || /^(https?:)?\/\/|^data:/.test(value)) return null;
  const rel = decodeURI(value).replace(/^\/+/, "").replace(/^public\//, "");
  const file = path.join("public", rel);
  if (fs.existsSync(file)) return file;
  if (fs.existsSync(file.normalize("NFD"))) return file.normalize("NFD");
  return null;
}

// Adds a dark-mode rule to an svg: every filled shape turns light. Meant for
// one-colour marks; shapes drawn with fill="none" keep it.
export function withDarkMode(svg) {
  const style =
    `<style>@media (prefers-color-scheme: dark){` +
    `path,circle,ellipse,rect,polygon,polyline,text{fill:${DARK_FG}!important}` +
    `[fill="none"]{fill:none!important}}</style>`;
  return svg.replace(/<svg\b[^>]*>/, (open) => open + style);
}

// The mark centred on a square canvas, `pad` (a fraction) clear on each side.
async function square(input, size, pad, background) {
  const inner = Math.max(1, Math.round(size * (1 - 2 * pad)));
  const mark = await sharp(input, { density: 2400 })
    .resize({ width: inner, height: inner, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toBuffer();
}

// An .ico holding PNG images (supported by every browser that reads .ico).
export function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const o = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, o);
    header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt16LE(1, o + 4);
    header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(data.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

async function main() {
  const data = settings();
  let file = sourceFile(data.favicon);
  if (!file) {
    if (data.favicon) console.warn(`favicons: ${data.favicon} not found, using ${FALLBACK}`);
    file = FALLBACK;
  }
  const raw = fs.readFileSync(file);
  const isSvg = file.toLowerCase().endsWith(".svg");
  const darkMode = data.faviconDarkMode !== false;

  let svg;
  if (isSvg) {
    svg = raw.toString("utf8");
    if (darkMode) svg = withDarkMode(svg);
  } else {
    const png = await square(raw, 256, 0, { r: 0, g: 0, b: 0, alpha: 0 });
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">` +
      `<image width="256" height="256" href="data:image/png;base64,${png.toString("base64")}"/></svg>`;
  }

  const clear = { r: 0, g: 0, b: 0, alpha: 0 };
  const white = { r: 255, g: 255, b: 255, alpha: 1 };
  const icoPngs = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await square(raw, size, 0.02, clear) })),
  );

  fs.writeFileSync(path.join(OUT, "favicon.svg"), svg);
  fs.writeFileSync(path.join(OUT, "favicon.ico"), ico(icoPngs));
  fs.writeFileSync(path.join(OUT, "apple-touch-icon.png"), await square(raw, 180, 0.18, white));
  fs.writeFileSync(path.join(OUT, "icon-512.png"), await square(raw, 512, 0.18, white));
  fs.writeFileSync(
    path.join(OUT, "site.webmanifest"),
    JSON.stringify(
      {
        name: SITE_NAME,
        short_name: SITE_NAME,
        icons: [
          { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "browser",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`favicons: made from ${file}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
