import { useEffect, useState, type RefObject } from "react";

// Whether the element is on screen or within about a screen of it. The index
// uses it to keep its grid videos from downloading (and playing) until the
// visitor gets near them: dozens of looping clips would otherwise all load at
// once on the first visit, several MB on a phone. `enabled: false` reports
// true straight away, for media that has to load regardless.
export function useNearViewport(ref: RefObject<Element | null>, enabled = true): boolean {
  const [near, setNear] = useState(!enabled);

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { rootMargin: "100% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, enabled]);

  return near;
}
