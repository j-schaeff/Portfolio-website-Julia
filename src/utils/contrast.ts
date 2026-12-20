// Text that floats over images (corner controls, the detail page's metadata,
// the mobile caption) turns plain black or white depending on what sits behind
// it, so it stays readable without inverting into odd colours the way
// mix-blend-mode: difference did. Mark an element with `data-contrast`; a
// low-rate loop samples the pixels under it and sets its colour inline. Over
// the bare page the same rule picks the theme's contrast (black on white,
// white on dark). The CSS colour (var(--fg)) shows until the first sample.
// On an upright phone's project page all of it shares one colour, the theme
// switch included: data-contrast="shared" (see SHARED_COLOR).

// Long edge of the downscaled copy we read pixels from: fine enough that a
// line of small text covers more than a pixel or two of a full-screen image.
const SAMPLE_SIZE = 96;
const TICK_MS = 120;
const COLS = 8;
const ROWS = 3;
// Contrast ratio below which a point counts as hard to read.
const MIN_CONTRAST = 3;

interface Sample {
  key: string;
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

// null = the media can't be read (cross-origin, e.g. a Dropbox video).
const cache = new WeakMap<HTMLImageElement | HTMLVideoElement, Sample | null>();
let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;

function context(): CanvasRenderingContext2D | null {
  if (!canvas) {
    canvas = document.createElement("canvas");
    ctx = canvas.getContext("2d", { willReadFrequently: true });
  }
  return ctx;
}

function naturalSize(el: HTMLImageElement | HTMLVideoElement): [number, number] {
  return el instanceof HTMLImageElement
    ? [el.naturalWidth, el.naturalHeight]
    : [el.videoWidth, el.videoHeight];
}

function ready(el: HTMLImageElement | HTMLVideoElement): boolean {
  return el instanceof HTMLImageElement
    ? el.complete && el.naturalWidth > 0
    : el.readyState >= 2;
}

// Downscaled pixels of what the element currently shows. Images are cached
// per source; videos are redrawn each tick since the frame changes.
function sample(el: HTMLImageElement | HTMLVideoElement): Sample | null | undefined {
  if (!ready(el)) return undefined;
  const isVideo = el instanceof HTMLVideoElement;
  const key = el.currentSrc || (el as HTMLImageElement).src;
  const cached = cache.get(el);
  if (cached === null) return null;
  if (cached && cached.key === key && !isVideo) return cached;

  const c = context();
  if (!c || !canvas) return undefined;
  const [nw, nh] = naturalSize(el);
  const scale = SAMPLE_SIZE / Math.max(nw, nh);
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));
  canvas.width = w;
  canvas.height = h;
  try {
    c.drawImage(el, 0, 0, w, h);
    const s = { key, data: c.getImageData(0, 0, w, h).data, w, h };
    cache.set(el, s);
    return s;
  } catch {
    cache.set(el, null);
    return null;
  }
}

// sRGB channel (0–255) → linear light.
function linear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(r: number, g: number, b: number): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function pageLuminance(): number {
  const m = getComputedStyle(document.body).backgroundColor.match(/\d+(\.\d+)?/g);
  if (!m) return 1;
  return luminance(+m[0], +m[1], +m[2]);
}

interface Media {
  el: HTMLImageElement | HTMLVideoElement;
  rect: DOMRect;
  // The part of rect not clipped away by an ancestor (clippedRect): only
  // text over this counts as over the media.
  shown: DOMRect;
  // How the picture sits in its box: cropped to fill it (object-fit: cover)
  // or whole inside it, and its object-position as 0–1 fractions.
  cover: boolean;
  posX: number;
  posY: number;
}

// "40%" → 0.4. Positions here are always percentages; anything else centres.
function positionFraction(value: string): number {
  return value.endsWith("%") ? parseFloat(value) / 100 : 0.5;
}

// Luminance at viewport point (x, y) of a media element, following its
// object-fit and object-position: the first image on a phone is cropped
// around its focal point (StripImage), so most of it can be off screen.
// undefined = not over the picture itself, or unreadable.
function mediaLuminance(
  { el, rect, cover, posX, posY }: Media,
  x: number,
  y: number,
): number | undefined {
  const s = sample(el);
  if (!s) return undefined;
  // The real dimensions: the sample's are rounded, which would shift the crop.
  const [nw, nh] = naturalSize(el);
  const scaleX = rect.width / nw;
  const scaleY = rect.height / nh;
  const fit = cover ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const cw = nw * fit;
  const ch = nh * fit;
  const left = rect.left + (rect.width - cw) * posX;
  const top = rect.top + (rect.height - ch) * posY;
  const px = Math.floor(((x - left) / cw) * s.w);
  const py = Math.floor(((y - top) / ch) * s.h);
  if (px < 0 || py < 0 || px >= s.w || py >= s.h) return undefined;
  const i = (py * s.w + px) * 4;
  return luminance(s.data[i], s.data[i + 1], s.data[i + 2]);
}

// The part of an element's box that actually shows: its rect cut down by
// every ancestor that clips its overflow. The desktop strip hides images
// below its edge as they rise in on a project switch (ScrollStrip); without
// this they'd count as behind the metadata under the strip, and its text
// would flash to the other colour.
function clippedRect(el: Element): DOMRect {
  const r = el.getBoundingClientRect();
  let left = r.left;
  let top = r.top;
  let right = r.right;
  let bottom = r.bottom;
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(a);
    const clipsX = overflowX !== "visible";
    const clipsY = overflowY !== "visible";
    if (!clipsX && !clipsY) continue;
    const c = a.getBoundingClientRect();
    if (clipsX) {
      left = Math.max(left, c.left);
      right = Math.min(right, c.right);
    }
    if (clipsY) {
      top = Math.max(top, c.top);
      bottom = Math.min(bottom, c.bottom);
    }
  }
  return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}

function visibleMedia(): Media[] {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const out: Media[] = [];
  document.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video").forEach((el) => {
    const full = el.getBoundingClientRect();
    if (full.width === 0 || full.height === 0) return;
    if (full.right < 0 || full.bottom < 0 || full.left > vw || full.top > vh) return;
    // Points outside the shown part are skipped; the full box still maps
    // them onto the picture (mediaLuminance).
    const shown = clippedRect(el);
    if (shown.width === 0 || shown.height === 0) return;
    const { objectFit, objectPosition } = getComputedStyle(el);
    const [posX, posY] = objectPosition.split(" ").map(positionFraction);
    out.push({ el, rect: full, shown, cover: objectFit === "cover", posX, posY: posY ?? 0.5 });
  });
  return out;
}

// The box the text itself fills, without the target's padding: the Index
// button and the arrow are padded into larger tap targets, and what's behind
// that empty margin doesn't affect how the text reads.
function textBox(target: HTMLElement, r: DOMRect) {
  const style = getComputedStyle(target);
  const left = r.left + parseFloat(style.paddingLeft);
  const top = r.top + parseFloat(style.paddingTop);
  return {
    left,
    top,
    width: r.right - parseFloat(style.paddingRight) - left,
    height: r.bottom - parseFloat(style.paddingBottom) - top,
  };
}

// How the points sampled behind some text read. Several pieces of text can add
// to one, to be judged together.
interface Reading {
  blackHard: number; // points where black text is hard to read
  whiteHard: number;
  logAdvantage: number; // summed log contrast, black's minus white's
  count: number;
  video: Media | null; // a video behind the text
}

function newReading(): Reading {
  return { blackHard: 0, whiteHard: 0, logAdvantage: 0, count: 0, video: null };
}

// Adds the points behind one piece of text, always the same number, so a long
// description counts no more than the arrow. Hidden or off-screen text adds none.
function read(target: HTMLElement, media: Media[], page: number, into: Reading) {
  const r = target.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  if (r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) return;

  const box = textBox(target, r);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = box.left + ((col + 0.5) / COLS) * box.width;
      const y = box.top + ((row + 0.5) / ROWS) * box.height;
      // The last match in document order is (roughly) the one on top.
      let lum: number | undefined = page;
      for (let i = media.length - 1; i >= 0; i--) {
        const m = media[i];
        if (x < m.shown.left || x > m.shown.right || y < m.shown.top || y > m.shown.bottom) continue;
        const l = mediaLuminance(m, x, y);
        if (l !== undefined && !into.video && m.el instanceof HTMLVideoElement) into.video = m;
        // Over unreadable media we can't tell; leave the point out.
        lum = l ?? (sample(m.el) === null || !ready(m.el) ? undefined : page);
        break;
      }
      if (lum === undefined) continue;
      const black = (lum + 0.05) / 0.05;
      const white = 1.05 / (lum + 0.05);
      if (black < MIN_CONTRAST) into.blackHard++;
      if (white < MIN_CONTRAST) into.whiteHard++;
      into.logAdvantage += Math.log(black / white);
      into.count++;
    }
  }
}

// Over a video the frames keep changing, so the colour follows a tally of
// every tick's verdict (light or dark) instead: whichever the video has mostly
// shown behind the text wins, and it doesn't flick with each cut. The tally
// restarts when a different video (or source) comes behind the text, or when
// the video moves: slid aside, what it showed there no longer counts.
interface Tally {
  key: string;
  video: Element;
  light: number;
  dark: number;
}
// Kept per piece of text, or on <html> for the shared colour.
const tallies = new WeakMap<HTMLElement, Tally>();

// The colour for a reading. undefined = nothing readable behind the text.
function pick(owner: HTMLElement, reading: Reading): string | undefined {
  const { blackHard, whiteHard, logAdvantage, count, video } = reading;
  if (count === 0) return undefined;
  // Whichever colour is hard to read at fewer points. Averaging the
  // brightness instead lets a small bright or dark patch decide for all the
  // text. On a tie, the colour with more contrast overall; that's logged so
  // one extreme point can't outweigh the rest.
  const light = blackHard === whiteHard ? logAdvantage > 0 : blackHard < whiteHard;

  if (!video) {
    tallies.delete(owner);
    return light ? "#000" : "#fff";
  }

  const { el, rect } = video;
  const place = [rect.left, rect.top, rect.width, rect.height].map(Math.round).join();
  const key = `${el.currentSrc} ${place}`;
  let tally = tallies.get(owner);
  if (!tally || tally.video !== el || tally.key !== key) {
    tally = { key, video: el, light: 0, dark: 0 };
    tallies.set(owner, tally);
  }
  if (light) tally.light++;
  else tally.dark++;
  return tally.light >= tally.dark ? "#000" : "#fff";
}

// Text marked data-contrast="shared" is judged together and takes one colour,
// so no piece can differ from the rest. It's a variable on <html> (index.css
// applies it), so text that's hidden, off screen or only just added has the
// right colour before it shows.
const SHARED_COLOR = "--shared-contrast";

function update() {
  const root = document.documentElement;
  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-contrast]"));
  const shared = targets.filter((target) => target.dataset.contrast === "shared");
  if (shared.length === 0) {
    root.style.removeProperty(SHARED_COLOR);
    tallies.delete(root);
  }
  if (targets.length === 0) return;
  const media = visibleMedia();
  const page = pageLuminance();

  if (shared.length > 0) {
    const reading = newReading();
    for (const target of shared) read(target, media, page, reading);
    const color = pick(root, reading);
    // Nothing readable behind any of it: all of it takes the theme colour.
    if (color) root.style.setProperty(SHARED_COLOR, color);
    else root.style.removeProperty(SHARED_COLOR);
  }

  for (const target of targets) {
    if (target.dataset.contrast === "shared") {
      // A colour of its own from before it was shared would override it.
      target.style.removeProperty("color");
      continue;
    }
    const r = target.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) continue;
    const reading = newReading();
    read(target, media, page, reading);
    const color = pick(target, reading);
    // Nothing readable behind it: keep the theme colour from the CSS.
    if (color) target.style.color = color;
    else target.style.removeProperty("color");
  }
}

// Starts the loop; returns a function that stops it.
export function startContrast(): () => void {
  let last = 0;
  let frame = 0;
  const loop = (t: number) => {
    if (t - last >= TICK_MS && document.visibilityState === "visible") {
      last = t;
      update();
    }
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(frame);
}
