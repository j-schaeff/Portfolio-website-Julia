import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

// Plays a row-by-row reveal across the grid on first page load: each row lights
// up left→right, top row first, so the images appear in the same reading order
// as the projects themselves.
//
// The grid is a flex-wrap of variable-width images whose rows sit on their
// line's bottom, so which image lands on
// which row is only known once the browser has laid everything out — and that
// depends on each image's aspect ratio (known from the build, or measured once
// it loads). So we wait for the layout, measure the cells, group them into
// rows by their vertical overlap, order each row left→right, and stamp a
// staggered transition delay onto every cell. The actual fade/rise is done in
// CSS off the data-reveal attribute.

// Fresh loads double as the loading screen: the logo covers the page while
// the media of the first rows loads ("loading"), the reveal then plays
// behind it ("run"), and once the first row has revealed and a short pause
// has passed the logo slides down out of the viewport, leaving its small
// copy in the grid's last slot. The rest of the screen doesn't hold the logo
// up: each of those cells grows in once its own media has arrived (marked
// data-ready), on its staggered turn or straight away if that has passed.
// On a phone's connection waiting for every visible image (about 20) kept the
// whole page blank for seconds. Media below the fold keeps loading after that;
// those cells reveal with the last visible one, as before.
// null skips all of it (returning from a project, or reduced motion).
export type RevealState = "loading" | "run" | null;

// The loading logo: over the page, sliding out of view, or gone (only the
// grid's copy remains, and only shows once the big one is out of sight).
export type LogoPhase = "overlay" | "leaving" | "gone";

// Milliseconds between each image lighting up, at most.
const STEP_MS = 150;
// The whole stagger, first visible cell to last, fits in this; a screen with
// many cells (a phone shows about 20) steps faster instead of taking longer.
const TOTAL_STAGGER_MS = 1600;
// The logo waits for the media of this many rows (the rest reveal as they load).
const GATE_ROWS = 2;
// Each cell's own fade/rise. Keep in sync with the transition in
// GridView.module.css.
const REVEAL_MS = 1300;
// Rows are detected by vertical overlap; allow for sub-pixel rounding.
const ROW_TOLERANCE_PX = 10;
// The on-screen media should be loaded before the reveal, so this is only a
// safety net for a dead asset — long enough that normal loads always finish
// first.
const MAX_WAIT_MS = 15000;
// Pause between the reveal finishing and the logo leaving.
const LOGO_DELAY_MS = 200;
// The logo pulses on its own for at least this long before the reveal starts,
// even when everything is cached, so the loading screen never just flashes
// and the logo gets a moment by itself before the projects come in.
// Counted from mount, so slow loads aren't held up any further.
const MIN_LOGO_MS = 1200;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

// Order cells in reading order: rows top to bottom, each row left→right.
// Measures layout boxes (offset*), not client rects: the images are scaled down
// while the loading screen is up, which would shift their tops. A cell joins
// the current row while it overlaps it vertically; a row's cells needn't share
// a top or a bottom edge.
function readingOrder(cells: HTMLElement[]): HTMLElement[][] {
  const measured = cells
    .map((el) => ({
      el,
      top: el.offsetTop,
      bottom: el.offsetTop + el.offsetHeight,
      left: el.offsetLeft,
    }))
    .sort((a, b) => a.top - b.top || a.left - b.left);

  const rows: { bottom: number; items: typeof measured }[] = [];
  for (const item of measured) {
    const row = rows[rows.length - 1];
    if (row && item.top < row.bottom - ROW_TOLERANCE_PX) {
      row.items.push(item);
      row.bottom = Math.max(row.bottom, item.bottom);
    } else {
      rows.push({ bottom: item.bottom, items: [item] });
    }
  }

  return rows.map((row) => {
    row.items.sort((a, b) => a.left - b.left);
    return row.items.map((i) => i.el);
  });
}

// The cell's layout box in viewport coordinates. Built from offsets rather
// than its client rect, which the loading screen's scale-down would skew.
function layoutBox(el: HTMLElement): { top: number; bottom: number } {
  const parent = el.offsetParent as HTMLElement | null;
  // Offsets against <body> (or none) are measured from the document's top.
  const origin =
    parent && parent !== document.body
      ? parent.getBoundingClientRect().top + parent.clientTop
      : -window.scrollY;
  const top = origin + el.offsetTop;
  return { top, bottom: top + el.offsetHeight };
}

// Whether any of the cell shows in the viewport (a refresh may restore a
// scrolled position, so it needn't be the top of the page).
function onScreen(el: HTMLElement): boolean {
  const { top, bottom } = layoutBox(el);
  return bottom > 0 && top < window.innerHeight;
}

// Resolve once every <img> among the given media has loaded, plus each
// video's poster (the video itself only starts loading once the reveal begins)
// — or after MAX_WAIT_MS, so a stalled asset can't freeze the loading screen.
// A video without a poster is waited on up to its first frame.
function whenMediaReady(
  elements: (HTMLImageElement | HTMLVideoElement)[],
  done: () => void,
): () => void {
  const media = elements.map((el) => {
    if (!(el instanceof HTMLVideoElement) || !el.poster) return el;
    const poster = new Image();
    poster.src = el.poster;
    return poster;
  });

  const isReady = (el: HTMLImageElement | HTMLVideoElement) =>
    el instanceof HTMLImageElement
      ? el.complete && el.naturalWidth > 0
      : el.readyState >= 2; // HAVE_CURRENT_DATA → first frame is ready

  let pending = media.filter((el) => !isReady(el)).length;
  let settled = false;
  // Declared up front: when everything is already cached, finish() (and so
  // cleanup) runs before the timeout below is ever set.
  let timer = 0;
  const finish = () => {
    if (settled) return;
    settled = true;
    cleanup();
    done();
  };

  const onReady = (event: Event) => {
    const el = event.currentTarget as HTMLImageElement | HTMLVideoElement;
    el.removeEventListener("load", onReady);
    el.removeEventListener("loadeddata", onReady);
    el.removeEventListener("error", onReady);
    pending -= 1;
    if (pending <= 0) finish();
  };

  const cleanup = () => {
    window.clearTimeout(timer);
    for (const el of media) {
      el.removeEventListener("load", onReady);
      el.removeEventListener("loadeddata", onReady);
      el.removeEventListener("error", onReady);
    }
  };

  if (pending === 0) {
    // Already cached: hand back a no-op cleanup but still resolve async so the
    // caller can wire up state before we flip it.
    queueMicrotask(finish);
    return cleanup;
  }

  for (const el of media) {
    if (isReady(el)) continue;
    el.addEventListener("load", onReady);
    el.addEventListener("loadeddata", onReady);
    el.addEventListener("error", onReady);
  }
  timer = window.setTimeout(finish, MAX_WAIT_MS);
  return cleanup;
}

export function useRowReveal(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  // Justified widths are applied, so measured positions are final.
  layoutReady: boolean,
) {
  // Decide once, at mount: a fresh load with motion allowed starts hidden so
  // there's no flash of fully-laid-out images before the reveal runs.
  const [state, setState] = useState<RevealState>(() =>
    enabled && !prefersReducedMotion() ? "loading" : null,
  );
  const [logo, setLogo] = useState<LogoPhase>(() =>
    state === "loading" ? "overlay" : "gone",
  );
  // How long the first row takes to reveal, measured when it starts.
  const revealMs = useRef(0);
  // When the logo went up, for MIN_LOGO_MS.
  const shownAt = useRef(performance.now());
  // When the reveal started, so a cell that's ready late skips the part of
  // its stagger that has already passed.
  const runAt = useRef<number | null>(null);
  // The per-cell waits outlive the "loading" state (the effect below cleans
  // up when it flips to "run"), so they're cancelled on re-measure or unmount.
  const lateWaits = useRef<(() => void)[]>([]);
  const cancelLate = useCallback(() => {
    lateWaits.current.forEach((cancel) => cancel());
    lateWaits.current = [];
  }, []);
  useEffect(() => cancelLate, [cancelLate]);

  useLayoutEffect(() => {
    if (state !== "loading") return;
    const container = ref.current;
    if (!container) {
      setState(null);
      setLogo("gone");
      return;
    }
    if (!layoutReady) return;

    // One more frame so flex-wrap has settled before we read positions.
    let cancelWait = () => {};
    let holdTimer = 0;
    const raf = requestAnimationFrame(() => {
      const rows = readingOrder(
        Array.from(container.querySelectorAll<HTMLElement>("[data-grid-cell]")),
      );
      const cells = rows.flat();
      // Reading order runs top to bottom, so the visible cells are one stretch.
      const visible = cells.filter(onScreen);
      const lastVisible = visible.length ? cells.indexOf(visible[visible.length - 1]) : 0;
      const step = Math.min(STEP_MS, TOTAL_STAGGER_MS / Math.max(lastVisible, 1));
      // Cells below the fold reveal together with the last visible one, so
      // none is still hidden when the visitor scrolls down.
      const delays = cells.map((_, i) => Math.round(Math.min(i, lastVisible) * step));
      cells.forEach((cell, i) => cell.style.setProperty("--reveal-delay", `${delays[i]}ms`));
      // The logo leaves as soon as the first row's images have grown in; the
      // rest of the reveal carries on as it slides away.
      const firstRowLast = Math.min((rows[0]?.length ?? 1) - 1, lastVisible);
      revealMs.current = delays[firstRowLast] + REVEAL_MS;

      // A video shown over its poster <img> (GridImage) is waited on through
      // that image: the video itself only loads once the reveal has started.
      const mediaOf = (cell: HTMLElement) =>
        Array.from(cell.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video")).filter(
          (el) => !(el instanceof HTMLVideoElement && el.parentElement?.querySelector(":scope > img")),
        );
      const gate = new Set(rows.slice(0, GATE_ROWS).flat().filter((c) => visible.includes(c)));
      const markReady = (cell: HTMLElement) => cell.setAttribute("data-ready", "");
      // Below the fold, and the gate's own cells: ready with the reveal.
      cells.forEach((cell) => {
        if (gate.has(cell) || !visible.includes(cell)) markReady(cell);
      });
      // The rest of the screen: each cell once its media is in. If its turn
      // in the stagger has passed by then, it starts at once.
      cancelLate();
      visible.forEach((cell) => {
        if (gate.has(cell)) return;
        lateWaits.current.push(
          whenMediaReady(mediaOf(cell), () => {
            const i = cells.indexOf(cell);
            const elapsed = runAt.current === null ? 0 : performance.now() - runAt.current;
            cell.style.setProperty("--reveal-delay", `${Math.max(0, delays[i] - elapsed)}ms`);
            markReady(cell);
          }),
        );
      });
      cancelWait = whenMediaReady([...gate].flatMap(mediaOf), () => {
        const remaining = MIN_LOGO_MS - (performance.now() - shownAt.current);
        holdTimer = window.setTimeout(() => {
          runAt.current = performance.now();
          setState("run");
        }, Math.max(0, remaining));
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      cancelWait();
      window.clearTimeout(holdTimer);
    };
  }, [state, layoutReady, ref, cancelLate]);

  // Once the first row has finished revealing, pause, then send the logo off.
  useEffect(() => {
    if (state !== "run" || logo !== "overlay") return;
    const timer = window.setTimeout(() => setLogo("leaving"), revealMs.current + LOGO_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state, logo]);

  // Called once the big logo has left the viewport.
  const logoGone = useCallback(() => setLogo("gone"), []);

  return { state, logo, logoGone };
}
