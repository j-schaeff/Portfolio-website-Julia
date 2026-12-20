import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, m } from "framer-motion";
import { Link } from "react-router-dom";
import { useProjects } from "../../hooks/useProjects";
import { SITE_DESCRIPTION, usePageMeta } from "../../hooks/usePageMeta";
import { introPending, markIntroPlayed } from "../../utils/intro";
import { useRowReveal } from "../../hooks/useRowReveal";
import { useIsMobile } from "../../hooks/useIsMobile";
import { useLogoFold } from "../../hooks/useLogoFold";
import {
  ABOUT_LIFT_STATE,
  ABOUT_LOGO_ATTR,
  liftLogo,
  usePullToAbout,
} from "../../hooks/usePullToAbout";
import { LOGO_KEY, useJustifiedRows } from "../../hooks/useJustifiedRows";
import { GRID_EXIT_TRANSITION, ZOOM_TRANSITION } from "../../utils/motion";
import { GridItem } from "./GridItem";
import { LogoCell, LogoOverlay } from "./Logo";
import styles from "./GridView.module.css";

export function GridView() {
  const { projects } = useProjects();
  usePageMeta(SITE_DESCRIPTION);
  const gridRef = useRef<HTMLElement>(null);
  // Logo + row reveal only when the visitor first enters the site (or
  // refreshes); coming back from a project just fades the grid in.
  const [freshLoad] = useState(introPending);
  useEffect(markIntroPlayed, []);
  const { widths, labelWidths, mobileRows, reportAspect } = useJustifiedRows(gridRef, projects);
  const { state: reveal, logo, logoGone } = useRowReveal(gridRef, freshLoad, widths !== null);
  // Phones: pulling past the logo at the bottom opens About.
  // Only once the intro is over and the logo is in place.
  const isMobile = useIsMobile();
  usePullToAbout(gridRef, isMobile && logo === "gone");
  // Phones: the logo row is either wholly on the first screen or below it.
  useLogoFold(gridRef, isMobile);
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
      // (About's side sheet slides over the index without it leaving; see
      // AnimatedRoutes.)
      initial={{ opacity: reveal ? 1 : 0 }}
      animate={{ opacity: 1 }}
      // Fade out quickly as we hand off to the detail page, whose strip images
      // rise in from the bottom over the fading grid.
      exit={{ opacity: 0, transition: GRID_EXIT_TRANSITION }}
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
          playVideos={logo === "gone"}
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
