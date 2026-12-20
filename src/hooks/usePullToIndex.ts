import { useEffect, useRef, type RefObject } from "react";
import { DAMPING, PULL_MAX, PULL_THRESHOLD } from "./usePullToAbout";

// The way back from About on phones, the reverse of the index's pull up
// (usePullToAbout): once About is scrolled to its top, pulling further down
// drags the page with the finger (damped, like a rubber band) and uncovers an
// "Index" hint above it; letting go past PULL_THRESHOLD calls `onRelease`
// (AboutView slides the page away downward to the index). A shorter pull
// eases back. The same distance and feel as the pull up, so the two read as
// one gesture each way.
//
// `el` is About's own scroller (the page scrolls inside it on phones). The
// pull is written to it as the --pull / --pull-p CSS variables (no re-render
// per frame), with data-pull "active" while the finger is down and "armed"
// past the threshold. A swipe that reaches the top partway through flows
// straight into the pull, counted from where the scroll stopped.
export function usePullToIndex(
  el: RefObject<HTMLElement | null>,
  enabled: boolean,
  onRelease: () => void,
) {
  const onReleaseRef = useRef(onRelease);
  onReleaseRef.current = onRelease;

  useEffect(() => {
    const scroller = el.current;
    if (!enabled || !scroller) return;

    let startY: number | null = null;
    let pull = 0;
    const atTop = () => scroller.scrollTop <= 0;

    const set = (value: number, active: boolean) => {
      pull = value;
      scroller.style.setProperty("--pull", `${value}px`);
      scroller.style.setProperty("--pull-p", `${Math.min(value / PULL_THRESHOLD, 1)}`);
      if (value >= PULL_THRESHOLD) scroller.dataset.pull = "armed";
      else if (active) scroller.dataset.pull = "active";
      else delete scroller.dataset.pull;
    };

    const onTouchStart = (event: TouchEvent) => {
      startY = event.touches.length === 1 && atTop() ? event.touches[0].clientY : null;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      if (startY === null) {
        if (atTop()) startY = event.touches[0].clientY;
        return;
      }
      const dy = event.touches[0].clientY - startY;
      if (dy <= 0) {
        // Back up past the start: hand the gesture to normal scrolling, and
        // start counting again from the next time it's at the top.
        if (pull > 0) set(0, false);
        if (!atTop()) startY = null;
        return;
      }
      // Cancelled so the browser's own overscroll doesn't bounce as well.
      if (event.cancelable) event.preventDefault();
      set(Math.min(dy * DAMPING, PULL_MAX), true);
    };

    const onTouchEnd = () => {
      if (startY === null) return;
      startY = null;
      // Past the threshold the page stays where it was pulled to, and
      // AboutView's exit carries it on down from there.
      if (pull >= PULL_THRESHOLD) onReleaseRef.current();
      else set(0, false);
    };

    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchmove", onTouchMove, { passive: false });
    scroller.addEventListener("touchend", onTouchEnd, { passive: true });
    scroller.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchmove", onTouchMove);
      scroller.removeEventListener("touchend", onTouchEnd);
      scroller.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [el, enabled]);
}
