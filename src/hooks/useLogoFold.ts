import { useLayoutEffect, type RefObject } from "react";

// Marks the mobile index's logo row cell (Logo.tsx), so its height can be read.
export const LOGO_CELL_ATTR = "data-logo-cell";

// The smallest gap left between the last row and the logo when shrinking it
// lets the logo fit on the first screen (the usual gap is 72px, see
// GridView.module.css). Keep in step with the `fit` padding there.
const MIN_GAP = 24;
// Space under the logo, to the page's bottom edge (Logo.module.css).
const LOGO_BOTTOM = 8;

// Mobile index: the logo row must never straddle the fold. Rows on phones are
// one fixed height, so whether the page is a little taller than the first
// screen depends on the device and on how many projects there are; on many
// large phones it was, and the logo showed cut off at the bottom. This picks
// one of two layouts, as data-logo on the grid (GridView.module.css):
//   "fit"   – the rows, a gap of at least MIN_GAP and the logo fit on the
//             first screen: the logo stays pinned to the screen's bottom.
//   "below" – they don't: the page grows so the logo starts at the fold or
//             lower, and only comes up as you scroll.
// The first screen is measured as 100svh (toolbars showing), which is what a
// visitor sees on arrival. Only the rows' end is measured, which neither
// layout moves, so switching can't feed back into the measurement.
export function useLogoFold(gridRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!enabled || !grid) return;

    // 100svh in pixels: JS has no direct reading of it (innerHeight follows
    // the toolbars). Fixed to <body>, not the grid, whose translate (the pull
    // to About) would make it the containing block.
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);

    let frame = 0;
    const measure = () => {
      frame = 0;
      const logo = grid.querySelector<HTMLElement>(`[${LOGO_CELL_ATTR}]`);
      if (!logo) return;
      const top = grid.getBoundingClientRect().top;
      // The lowest point of any image row (label band included), in the
      // grid's own coordinates. The logo cell is out of the flow.
      let rowsEnd = 0;
      for (const cell of grid.querySelectorAll("[data-grid-cell]")) {
        rowsEnd = Math.max(rowsEnd, cell.getBoundingClientRect().bottom - top);
      }
      const screen = probe.getBoundingClientRect().height;
      const needed = grid.offsetTop + rowsEnd + MIN_GAP + logo.offsetHeight + LOGO_BOTTOM;
      grid.dataset.logo = needed <= screen + 0.5 ? "fit" : "below";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    // Rows settle as images report their sizes, and change with the width;
    // the grid's own size follows both.
    const observer = new ResizeObserver(schedule);
    observer.observe(grid);
    observer.observe(probe);
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      probe.remove();
      delete grid.dataset.logo;
    };
  }, [gridRef, enabled]);
}
