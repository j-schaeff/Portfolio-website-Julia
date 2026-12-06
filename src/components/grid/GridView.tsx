import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { useProjects } from "../../hooks/useProjects";
import { SITE_DESCRIPTION, usePageMeta } from "../../hooks/usePageMeta";
import { introPending, markIntroPlayed } from "../../utils/intro";
import { useRowReveal } from "../../hooks/useRowReveal";
import { useIsMobile } from "../../hooks/useIsMobile";
import {
  ABOUT_LIFT_STATE,
  ABOUT_LOGO_ATTR,
  liftLogo,
  usePullToAbout,
} from "../../hooks/usePullToAbout";
import { LOGO_KEY, useJustifiedRows } from "../../hooks/useJustifiedRows";
import {
  ABOUT_SHEET_STATE,
  GRID_EXIT_TRANSITION,
  SHEET_TRANSITION,
  ZOOM_TRANSITION,
} from "../../utils/motion";
import { GridItem } from "./GridItem";
import { LogoCell, LogoOverlay } from "./Logo";
import styles from "./GridView.module.css";

export function GridView() {
  const { projects } = useProjects();
  usePageMeta(undefined, SITE_DESCRIPTION);
  const gridRef = useRef<HTMLElement>(null);
  // Logo + row reveal only when the visitor first enters the site (or
  // refreshes); coming back from a project just fades the grid in.
  const [freshLoad] = useState(introPending);
  // Back from About's side sheet, which slides away to uncover the index.
  const { state: navState } = useLocation();
  const [uncovered] = useState(
    () => (navState as { enter?: string } | null)?.enter === ABOUT_SHEET_STATE.enter,
  );
  useEffect(markIntroPlayed, []);
  const { widths, labelWidths, mobileRows, reportAspect } = useJustifiedRows(gridRef, projects);
  const { state: reveal, logo, logoGone } = useRowReveal(gridRef, freshLoad, widths !== null);
  // Phones: pulling past the logo at the bottom opens About (it swipes up).
  // Only once the intro is over and the logo is in place.
  const isMobile = useIsMobile();
  usePullToAbout(gridRef, isMobile && logo === "gone");
  // Each project's first grid cell, counted across the whole grid, so the
  // first screen's media is fetched first (GridItem's gridPriority()).
  const firstIndexes = useMemo(() => {
    let next = 0;
    return projects.map((project) => {
      const first = next;
      next += project.images.filter((img) => !img.hideInGrid).length;
      return first;
    });
  }, [projects]);

  return (
    <m.main
      ref={gridRef}
      className={styles.grid}
      data-reveal={reveal ?? undefined}
      // Mobile: the shared row height and the cascade's scale (GridItem.module.css).
      style={
        mobileRows
          ? ({
              "--row-h": `${mobileRows.height}px`,
              "--row-scale": mobileRows.scale,
            } as CSSProperties)
          : undefined
      }
      // While the reveal plays, the per-cell reveal is the entrance, so the
      // container must be visible immediately instead of fading in as a block.
      // The same when About's side sheet slides away: the index is uncovered,
      // already in place.
      initial={{ opacity: reveal || uncovered ? 1 : 0 }}
      animate={{ opacity: 1 }}
      // Fade out quickly as we hand off to the detail page, whose strip images
      // rise in from the bottom over the fading grid. Under About's side
      // sheet it stays visible until the sheet has covered it. `enter` is how
      // the next page comes in, passed on by AnimatePresence (AnimatedRoutes).
      variants={{
        exit: (enter?: string) =>
          enter === ABOUT_SHEET_STATE.enter
            ? { opacity: 1, transition: { duration: SHEET_TRANSITION.duration } }
            : { opacity: 0, transition: GRID_EXIT_TRANSITION },
      }}
      exit="exit"
      transition={ZOOM_TRANSITION}
    >
      {/* Loading screen: stays over the grid while the reveal plays beneath
          it, then slides down out of view; the grid's copy appears after. */}
      <AnimatePresence onExitComplete={logoGone}>
        {logo === "overlay" && <LogoOverlay key="logo-overlay" />}
      </AnimatePresence>
      {projects.map((project, p) => (
        <GridItem
          key={project.slug}
          project={project}
          cellWidths={widths}
          labelWidth={labelWidths?.[project.slug]}
          onAspect={reportAspect}
          playVideos={reveal !== "loading"}
          firstIndex={firstIndexes[p]}
          small={isMobile}
        />
      ))}
      <LogoCell width={widths?.[LOGO_KEY]} showMark={logo === "gone"} lift={isMobile} />
      {/* Phones only: fades in under the logo as the page is pulled up past
          its bottom (usePullToAbout); also tappable once it shows. */}
      {isMobile && logo === "gone" && (
        <Link
          to="/about"
          state={ABOUT_LIFT_STATE}
          className={styles.pullHint}
          onClick={() => liftLogo(gridRef.current?.querySelector(`[${ABOUT_LOGO_ATTR}]`))}
        >
          About ↑
        </Link>
      )}
    </m.main>
  );
}
