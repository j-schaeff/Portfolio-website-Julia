import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { m } from "framer-motion";
import { Link } from "react-router-dom";
import { LOGO_PAD_LEFT, LOGO_WIDTH } from "../../hooks/useJustifiedRows";
import { ABOUT_SHEET_STATE } from "../../utils/motion";
import { ABOUT_LIFT_STATE, ABOUT_LOGO_ATTR, liftLogo } from "../../hooks/usePullToAbout";
import { LOGO_CELL_ATTR } from "../../hooks/useLogoFold";
import cellStyles from "./GridItem.module.css";
import infoStyles from "./InfoBlock.module.css";
import logoMask from "./logo-mask.svg";
import styles from "./Logo.module.css";

// The exit: eases in, so the logo gathers speed as it drops out of view.
const EXIT = { duration: 0.8, ease: [0.55, 0, 0.75, 0] } as const;

// The loading logo is a skeleton the whole time it's on screen: dimmed and
// slowly breathing, with a highlight sweeping across it. Both run as CSS
// opacity/transform animations (see Logo.module.css) so they stay on the
// compositor and keep moving smoothly while the main thread is busy loading
// images — animating the SVG itself repainted the whole logo every frame,
// which stuttered on phones.
const shimmerMask = { "--logo-mask": `url(${logoMask})` } as CSSProperties;

// The site's logo, used everywhere: the loading screen, the grid's last slot
// and the head of the About page. Inlined (not an <img>) so the fill can
// follow the theme via currentColor; `className` replaces the default
// full-size fill. Same paths as logo-mask.svg, which shapes the loading
// shimmer.
export function OverlayMark({ className = styles.svg }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 122 45.83"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M44.6976 22.6171C41.5189 22.6171 39.8379 20.7832 39.8379 18.3992C39.8379 16.1069 40.9688 14.7926 44.2392 14.2425C48.8544 13.4478 49.9853 12.9588 49.9853 10.9415C49.9853 9.29104 48.7321 7.61 45.7368 7.61C42.6804 7.61 41.794 9.07709 41.2133 11.0943L40.2352 10.9415C40.9688 8.4658 42.0997 6.72363 45.7368 6.72363C49.1295 6.72363 50.9939 8.43524 50.9939 11.7056V19.2856C50.9939 20.4776 51.1773 21.4862 51.3607 22.3115H50.3826C50.1992 21.9752 49.9853 20.8749 50.0464 19.9886H49.9547C49.16 21.5168 47.4179 22.6171 44.6976 22.6171ZM44.9727 21.7307C47.968 21.7307 49.9853 19.744 49.9853 17.3295V12.6531C49.6185 14.0285 48.3653 14.3342 44.3614 15.0983C42.1913 15.4956 40.8465 16.2291 40.8465 18.3075C40.8465 20.2636 42.0385 21.7307 44.9727 21.7307Z" />
      <path d="M36.0347 3.88096V1.09961H37.2879V3.88096H36.0347ZM32.4893 22.2501L36.0347 6.96796L37.0128 7.18191L33.4673 22.4641L32.4893 22.2501Z" />
      <path d="M29.6436 22.6176C26.8011 22.6176 25.6396 19.225 25.6396 15.2516C25.6396 10.0557 27.5346 4.03449 30.2549 0L31.2635 0.244514C28.635 3.9428 26.6177 10.2391 26.6177 15.3739C26.6177 18.7971 27.4429 21.7313 29.6436 21.7313H30.1326V22.6176H29.6436Z" />
      <path d="M15.7507 22.6171C11.8079 22.6171 10.0352 20.1108 10.0352 16.9933V7.0293H11.0438V16.7488C11.0438 19.958 12.6026 21.7308 15.7507 21.7308C18.9294 21.7308 20.4882 19.958 20.4882 16.7488V7.0293H21.4968V16.9933C21.4968 20.1108 19.6935 22.6171 15.7507 22.6171Z" />
      <path d="M0 28.4241V27.5378H1.65048C3.48434 27.5378 4.34014 26.4986 4.34014 23.9006V7.02909H5.34876V23.9006C5.34876 26.682 4.4624 28.4241 1.65048 28.4241H0ZM4.21788 3.88096V1.09961H5.47102V3.88096H4.21788Z" />
      <path d="M10.574 45.8301C7.18137 45.8301 4.5834 43.2932 4.6751 40.6036L5.65316 40.4202C5.62259 42.6819 7.51758 44.9437 10.7268 44.9437C13.9361 44.9437 15.0975 43.0793 15.1587 41.9178C15.2809 39.9311 13.7833 39.0753 12.0717 38.5863L8.95411 37.6999C7.18137 37.2109 4.98074 36.2634 5.19469 33.4821C5.34751 31.6482 7.02855 29.9366 10.7574 29.9672C14.2723 29.9977 15.9839 32.4123 15.8922 35.102L14.9142 35.2854C14.9753 33.0542 13.8138 30.8535 10.6351 30.8535C7.45645 30.8535 6.29501 32.1984 6.17275 33.696C5.98936 35.8355 8.06774 36.4774 9.32088 36.8136L12.4079 37.6999C14.2723 38.2501 16.3507 39.3199 16.1367 42.1929C15.9839 44.0573 14.0584 45.8301 10.574 45.8301ZM25.8435 45.8301C21.7479 45.8301 19.0888 42.3152 19.0888 37.8833C19.0888 33.4515 21.7479 29.9366 25.8435 29.9366C29.4807 29.9366 31.1312 31.6788 31.9564 34.1545L30.9478 34.3379C30.3059 32.29 28.9 30.823 25.8435 30.823C22.2369 30.823 20.0974 34.0933 20.0974 37.8833C20.0974 41.6733 22.2369 44.9437 25.8435 44.9437C28.9 44.9437 30.3059 43.446 30.9478 41.4288L31.9564 41.5816C31.1312 44.0879 29.4807 45.8301 25.8435 45.8301ZM35.5238 45.5244V23.2124H36.5325V33.3292H36.5936C37.1438 31.5871 38.7025 29.9366 41.9424 29.9366C45.4878 29.9366 47.4745 32.1372 47.3522 35.7744L47.0466 45.5244H46.038L46.3436 35.7744C46.4353 32.5346 44.8765 30.823 41.6978 30.823C38.7942 30.823 36.5325 32.5651 36.5325 36.2634V45.5244H35.5238ZM55.9136 45.8301C52.7349 45.8301 51.0539 43.9962 51.0539 41.6122C51.0539 39.3199 52.1848 38.0056 55.4551 37.4554C60.0704 36.6608 61.2012 36.1717 61.2012 34.1545C61.2012 32.504 59.9481 30.823 56.9528 30.823C53.8964 30.823 53.01 32.29 52.4293 34.3073L51.4512 34.1545C52.1848 31.6788 53.3156 29.9366 56.9528 29.9366C60.3454 29.9366 62.2099 31.6482 62.2099 34.9186V42.4985C62.2099 43.6906 62.3933 44.6992 62.5766 45.5244H61.5986C61.4152 45.1882 61.2012 44.0879 61.2624 43.2015H61.1707C60.376 44.7297 58.6338 45.8301 55.9136 45.8301ZM56.1887 44.9437C59.184 44.9437 61.2012 42.957 61.2012 40.5424V35.8661C60.8345 37.2415 59.5813 37.5471 55.5774 38.3112C53.4073 38.7086 52.0625 39.4421 52.0625 41.5205C52.0625 43.4766 53.2545 44.9437 56.1887 44.9437ZM59.184 27.2775V25.6576H60.4983V27.2775H59.184ZM54.5076 27.2775V25.6576H55.8219V27.2775H54.5076ZM68.6071 45.5244V31.7399H65.5201V30.8535H68.6071V30.7618C65.948 26.4828 68.2403 23.8237 71.419 23.8237C73.039 23.8237 74.0781 24.3433 74.8423 25.3519L74.1393 25.9327C73.5891 25.0769 72.6722 24.7101 71.2357 24.7101C69.6463 24.7101 66.8038 26.2077 69.6157 30.8535H74.4144V31.7399H69.6157V45.5244H68.6071ZM79.8598 45.5244V31.7399H76.7728V30.8535H79.8598V30.7618C77.2007 26.4828 79.493 23.8237 82.6717 23.8237C84.2917 23.8237 85.3308 24.3433 86.095 25.3519L85.392 25.9327C84.8418 25.0769 83.9249 24.7101 82.4884 24.7101C80.899 24.7101 78.0565 26.2077 80.8684 30.8535H85.6671V31.7399H80.8684V45.5244H79.8598ZM92.7651 45.8301C89.9227 45.8301 88.7612 42.4374 88.7612 38.464C88.7612 33.2681 90.6562 27.2469 93.3764 23.2124L94.385 23.457C91.7565 27.1552 89.7393 33.4515 89.7393 38.5863C89.7393 42.0095 90.5645 44.9437 92.7651 44.9437H93.2542V45.8301H92.7651ZM102.977 45.8301C98.453 45.8301 96.0078 42.3152 96.0078 37.8833C96.0078 33.4515 98.3918 29.9366 102.946 29.9366C107.317 29.9366 109.548 33.6043 109.273 37.8528H97.0165C97.0776 41.765 98.942 44.9437 102.977 44.9437C105.758 44.9437 107.378 43.6294 108.02 41.3982L109.028 41.551C108.325 44.1185 106.4 45.8301 102.977 45.8301ZM97.047 36.9664H108.264C108.325 33.3292 106.155 30.823 102.946 30.823C99.6144 30.823 97.2915 33.207 97.047 36.9664ZM113.278 45.5244V30.2422H114.287V33.1153H114.378C114.684 31.4037 116.365 29.906 118.413 29.906C119.146 29.906 119.849 29.9977 120.613 30.3645L120.399 31.2509C119.635 30.8841 118.932 30.7924 118.168 30.7924C115.968 30.7924 114.287 33.207 114.287 35.7744V45.5244H113.278Z" />
    </svg>
  );
}

// Full-screen loading logo. Decorative and ignores the pointer. On exit it
// slides down past the bottom of the viewport (transform only, so it stays
// smooth on the compositor). The skeleton pulse runs for the overlay's whole
// life, through the reveal and the exit.
//
// Portalled to <body>: on phones the grid carries a `translate` (pull to
// About), and a transformed ancestor becomes the containing block for
// position: fixed. Inside the grid the overlay would span the whole (tall)
// grid instead of the viewport, pushing the logo off-centre and below the
// fold. AnimatePresence still sees the exit through the portal.
export function LogoOverlay() {
  return createPortal(
    <div className={styles.overlay} aria-hidden="true">
      <m.div
        className={styles.overlayMark}
        exit={{ y: "100vh", transition: EXIT }}
      >
        {/* Rotated on mobile (see the CSS). A separate layer so the rotation
            doesn't turn the exit's downward slide sideways. */}
        <div className={styles.overlayTurn}>
          <div className={`${styles.layer} ${styles.pulse}`}>
            <OverlayMark />
          </div>
          <div className={`${styles.layer} ${styles.shimmer}`} style={shimmerMask}>
            <div className={styles.band} />
          </div>
        </div>
      </m.div>
    </div>,
    document.body,
  );
}

interface LogoCellProps {
  // Justified width from useJustifiedRows; natural size until it's known.
  width: number | undefined;
  // Hidden while the overlay still shows the logo.
  showMark: boolean;
  // Phones: About opens by the logo gliding up into its heading, instead of
  // the side sheet.
  lift: boolean;
}

// The grid's final slot. Mirrors a GridItem cell (same reserved label band) so
// it shares the row's baseline, but isn't a data-grid-cell: the row reveal
// never hides it. Once shown, the logo is the link to the About page.
export function LogoCell({ width, showMark, lift }: LogoCellProps) {
  const cellWidth = width ?? LOGO_WIDTH + LOGO_PAD_LEFT;
  const style = {
    "--cell-w": `${cellWidth}px`,
    "--logo-pad": `${LOGO_PAD_LEFT}px`,
  } as CSSProperties;

  return (
    <div className={`${cellStyles.cell} ${styles.cell}`} style={style} {...{ [LOGO_CELL_ATTR]: "" }}>
      {showMark ? (
        // Opens About as a side sheet from the left (see AboutView); on
        // phones the logo itself glides up into About's heading.
        <Link
          to="/about"
          state={lift ? ABOUT_LIFT_STATE : ABOUT_SHEET_STATE}
          onClick={lift ? (event) => liftLogo(event.currentTarget) : undefined}
          className={styles.cellMark}
          aria-label="About"
          {...{ [ABOUT_LOGO_ATTR]: "" }}
        >
          {/* Desktop: "About" just above the logo, set like a project's
              title, so it's clear where the logo leads (hidden on phones,
              which have the pull hint). Inside the link, so it opens About
              too and moves with the logo's hover nudge; the link's
              aria-label already says it. */}
          <span className={`${infoStyles.title} ${styles.cellLabel}`} aria-hidden="true">
            About
          </span>
          {/* The loading screen's lighter lettering, as on the About page. */}
          <OverlayMark />
        </Link>
      ) : (
        <div className={styles.cellMark} aria-hidden="true" />
      )}
      <div className={cellStyles.label} />
    </div>
  );
}
