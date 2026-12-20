import { useLayoutEffect, useRef } from "react";
import { AnimatePresence, m, PresenceContext, type Variants } from "framer-motion";
import type { SwitchCustom } from "../../utils/motion";
import type { ImageSize, Project } from "../../types/project";
import { StripImage } from "./StripImage";
import styles from "./ScrollStrip.module.css";

interface ScrollStripProps {
  projects: Project[];
  activeIndex: number;
}

export function ScrollStrip({
  projects,
  activeIndex,
}: ScrollStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const activeProject = projects[activeIndex] ?? projects[0];
  // The page opens with the full rise. Each scroll to another project then
  // re-keys the group, and the switch plays out, then in (SWITCH_* in
  // motion.ts): one after another, left to right, the old images fade and
  // lift away in the scroll direction (their exits, which keep the old group
  // mounted until done); then the new ones play the rise from the opposite
  // side (StripImage's switchFrom). Direction is the shorter way round the
  // loop, as the wheel steps one project at a time.
  const lastIndexRef = useRef(activeIndex);
  const directionRef = useRef<1 | -1>(1);
  const switchedRef = useRef(false);
  if (lastIndexRef.current !== activeIndex) {
    const n = projects.length;
    const forward = (activeIndex - lastIndexRef.current + n) % n;
    directionRef.current = forward <= n / 2 ? 1 : -1;
    switchedRef.current = true;
    lastIndexRef.current = activeIndex;
  }
  const direction = directionRef.current;
  const custom: SwitchCustom = { direction };

  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    // Reset the active project strip to its first image whenever the project
    // changes. This prevents any stale horizontal offset or smooth rewind from
    // the previous project from being carried into the next one. The leaving
    // group is shifted by the same amount, so it doesn't jump sideways while
    // it lifts away.
    const offset = strip.scrollLeft;
    if (offset > 0) {
      strip
        .querySelectorAll<HTMLElement>("[data-project-slug]")
        .forEach((el) => {
          if (el.dataset.projectSlug !== activeProject?.slug) el.style.left = `${-offset}px`;
        });
    }
    strip.scrollTo({ left: 0, behavior: "auto" });
  }, [activeIndex, activeProject?.slug]);

  if (!activeProject) return null;

  // The project's largest image fills the strip height; the rest scale to it.
  const largest = activeProject.images.reduce<ImageSize>(
    (max, img) => (img.size > max ? img.size : max),
    1,
  );

  return (
    <div ref={stripRef} className={styles.strip}>
      {/* Keep strip images out of the route's AnimatePresence. A group
          leaving on a project switch must never hold up the detail route's
          exit, or the Index button would leave this page stuck on screen;
          the strip's own AnimatePresence only times the switch. */}
      <PresenceContext.Provider value={null}>
      <AnimatePresence custom={custom}>
      <m.div
        key={activeProject.slug}
        className={styles.group}
        data-project-slug={activeProject.slug}
        variants={groupVariants}
        custom={custom}
        exit="exit"
      >
        {activeProject.images.map((img, i) => (
          <StripImage
            key={img.src + i}
            index={i}
            src={img.full}
            original={img.src}
            aspect={img.aspect}
            placeholder={img.isVideo ? img.poster : img.thumb}
            alt={img.alt || `${activeProject.title} ${i + 1}`}
            size={img.size}
            largest={largest}
            isVideo={img.isVideo}
            hasAudio={img.hasAudio}
            start={img.start}
            rise
            // The page entrance's distance: a full viewport.
            switchFrom={switchedRef.current ? direction * window.innerHeight : undefined}
            switchable
          />
        ))}
      </m.div>
      </AnimatePresence>
      </PresenceContext.Provider>
    </div>
  );
}

// The leaving project's group only stops catching clicks; its images do the
// moving (StripImage's exit), and it stays mounted until they're done.
const groupVariants: Variants = {
  exit: { pointerEvents: "none", transition: { duration: 0 } },
};
