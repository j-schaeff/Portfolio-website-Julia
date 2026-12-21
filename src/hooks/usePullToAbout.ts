import { useEffect, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { animate } from "framer-motion";
import { aboutTeasePending, markAboutTeaseSeen } from "../utils/intro";
import {
  TEASE_DELAY,
  TEASE_HOLD,
  TEASE_LIFT,
  TEASE_RISE,
  TEASE_SETTLE,
} from "../utils/motion";
import { LOGO_CELL_ATTR } from "./useLogoFold";

// Router state that tells AboutView it was opened from the mobile index (the
// pull, the "About ↑" hint or a tap on the logo): the index's logo glides up
// from the bottom of the screen into About's heading while the page changes
// around it. Without a recorded logo position, About just fades in.
export const ABOUT_LIFT_STATE = { enter: "lift" } as const;

// Marks the index's logo link, so the lift can find it.
export const ABOUT_LOGO_ATTR = "data-about-logo";

// Where the index's logo was on screen when About was opened, handed from the
// grid to AboutView. A module variable rather than router state, so a refresh
// of /about (which keeps history state) doesn't replay the glide.
let logoOrigin: DOMRect | null = null;

// Records the index logo's position and hides it: AboutView's own logo takes
// its place from the same spot, so there is only ever one on screen.
export function liftLogo(mark: Element | null | undefined) {
  markAboutTeaseSeen();
  if (!(mark instanceof HTMLElement)) return;
  logoOrigin = mark.getBoundingClientRect();
  mark.style.visibility = "hidden";
}

// Read without clearing (React may call a state initializer twice in dev);
// AboutView clears it once the glide has started.
export const peekLogoOrigin = () => logoOrigin;
export const clearLogoOrigin = () => {
  logoOrigin = null;
};

// How far (after damping) the page has to be pulled before letting go opens
// About, and the most it follows the finger.
// Kept short (about 80px of finger travel) so the pull is easy to finish.
export const PULL_THRESHOLD = 56;
export const PULL_MAX = 120;
// The page follows the finger a little slower than it moves, like a rubber band.
export const DAMPING = 0.7;

const atBottom = () => {
  const scroller = document.scrollingElement ?? document.documentElement;
  return scroller.scrollTop + window.innerHeight >= scroller.scrollHeight - 2;
};

// Mobile index: once the page is scrolled to the bottom (the logo row), pulling
// further up lifts the grid and fades in an "About" hint under the logo;
// letting go past PULL_THRESHOLD opens About, the logo gliding up into its
// heading. The pull is written to the grid
// as the --pull CSS variable (no re-render per frame), with data-pull set to
// "active" while the finger is down and "armed" once past the threshold.
// The browser's own bounce is cancelled while pulling so the page doesn't
// rubber-band twice.
//
// It also teaches the gesture: the first time the logo is wholly on screen
// (and stays put for TEASE_DELAY), the page plays a short pull by itself, the
// logo lifting TEASE_LIFT px and "About ↑" fading in under it, then settling
// back (data-pull="tease"). Once per page load; a touch or scroll stops it at
// once, so a real pull starts from rest. With reduced motion the hint only
// fades in and out.
export function usePullToAbout(gridRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const navigate = useNavigate();

  useEffect(() => {
    const grid = gridRef.current;
    if (!enabled || !grid) return;

    let startY: number | null = null;
    let pull = 0;
    let teasing = false;
    let stopTease = () => {};

    const set = (value: number, active: boolean) => {
      pull = value;
      grid.style.setProperty("--pull", `${value}px`);
      // 0–1 toward the threshold, for the hint's fade (unitless, since not
      // every browser can divide one length by another in calc()).
      grid.style.setProperty("--pull-p", `${Math.min(value / PULL_THRESHOLD, 1)}`);
      if (value >= PULL_THRESHOLD) grid.dataset.pull = "armed";
      else if (active) grid.dataset.pull = "active";
      else delete grid.dataset.pull;
    };

    // The teaser: lift and hint progress (0–1) driven together, written
    // straight to the CSS variables, with data-pull="tease" so the CSS
    // transitions stay out of the way and the hint can be tapped.
    const tease = () => {
      teasing = true;
      markAboutTeaseSeen();
      grid.dataset.pull = "tease";
      const lift = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : TEASE_LIFT;
      const write = (p: number) => {
        grid.style.setProperty("--pull", `${p * lift}px`);
        grid.style.setProperty("--pull-p", `${p}`);
      };
      let controls: { stop(): void } | null = null;
      let hold = 0;
      // data-pull goes first, so if a touch cut the teaser short, the CSS
      // transition is back and eases the page down rather than snapping.
      const end = () => {
        teasing = false;
        stopTease = () => {};
        if (grid.dataset.pull === "tease") delete grid.dataset.pull;
        write(0);
      };
      stopTease = () => {
        controls?.stop();
        clearTimeout(hold);
        end();
      };
      controls = animate(0, 1, {
        ...TEASE_RISE,
        onUpdate: write,
        onComplete: () => {
          hold = window.setTimeout(() => {
            controls = animate(1, 0, { ...TEASE_SETTLE, onUpdate: write, onComplete: end });
          }, TEASE_HOLD * 1000);
        },
      });
    };

    // Waits for the logo to be wholly on screen for TEASE_DELAY.
    let teaseTimer = 0;
    const logoCell = grid.querySelector(`[${LOGO_CELL_ATTR}]`);
    const observer =
      logoCell && aboutTeasePending()
        ? new IntersectionObserver(
            ([entry]) => {
              clearTimeout(teaseTimer);
              if (!entry.isIntersecting || entry.intersectionRatio < 0.99) return;
              teaseTimer = window.setTimeout(() => {
                observer?.disconnect();
                if (aboutTeasePending() && !grid.dataset.pull) tease();
              }, TEASE_DELAY * 1000);
            },
            { threshold: [0, 0.99] },
          )
        : null;
    if (logoCell) observer?.observe(logoCell);

    // Any touch or scroll ends the teaser straight away.
    const onScroll = () => {
      if (teasing) stopTease();
    };

    const onTouchStart = (event: TouchEvent) => {
      if (teasing) stopTease();
      startY = event.touches.length === 1 && atBottom() ? event.touches[0].clientY : null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      // A swipe that only reaches the bottom partway through flows straight
      // into the pull, counted from where the page stopped, so it doesn't
      // need a second swipe.
      if (startY === null) {
        if (atBottom()) startY = event.touches[0].clientY;
        return;
      }
      const dy = startY - event.touches[0].clientY;
      if (dy <= 0) {
        // Back down past the start: hand the gesture to normal scrolling,
        // and start counting again from the next time it's at the bottom.
        if (pull > 0) set(0, false);
        if (!atBottom()) startY = null;
        return;
      }
      if (event.cancelable) event.preventDefault();
      // Found the gesture on their own: no need to show it.
      markAboutTeaseSeen();
      set(Math.min(dy * DAMPING, PULL_MAX), true);
    };

    const onTouchEnd = () => {
      if (startY === null) return;
      startY = null;
      const open = pull >= PULL_THRESHOLD;
      // Released: the grid eases back (the CSS transition returns once
      // data-pull is gone), or stays lifted while About slides over it.
      if (!open) set(0, false);
      else {
        liftLogo(grid.querySelector(`[${ABOUT_LOGO_ATTR}]`));
        navigate("/about", { state: ABOUT_LIFT_STATE });
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      clearTimeout(teaseTimer);
      stopTease();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      grid.style.removeProperty("--pull");
      grid.style.removeProperty("--pull-p");
      delete grid.dataset.pull;
    };
  }, [gridRef, enabled, navigate]);
}
