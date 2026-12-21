import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { animate, m, useIsPresent } from "framer-motion";
import { about } from "../../data/about";
import { renderRuns } from "../../utils/richText";
import { OverlayMark } from "../grid/Logo";
import { markIntroPlayed } from "../../utils/intro";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useIsMobile } from "../../hooks/useIsMobile";
import { usePullToIndex } from "../../hooks/usePullToIndex";
import {
  GRID_EXIT_TRANSITION,
  LIFT_TRANSITION,
  SHEET_COLUMN_DELAY,
  SHEET_COLUMN_SHIFT,
  SHEET_COLUMN_STAGGER,
  SHEET_COLUMN_TRANSITION,
  SHEET_TRANSITION,
} from "../../utils/motion";
import {
  ABOUT_LIFT_STATE,
  clearLogoOrigin,
  peekLogoOrigin,
} from "../../hooks/usePullToAbout";
import styles from "./AboutView.module.css";

// Sets a leading clause number ("1. Geltungsbereich") in the display face.
function withNumber(text: string) {
  const number = text.match(/^\d+\./)?.[0];
  if (!number) return text;
  return (
    <>
      <span className={styles.number}>{number}</span>
      {text.slice(number.length)}
    </>
  );
}

// `sheet`: opened from the index's logo, a full-screen sheet that slides out
// from the left edge, left to right, over the index (which AnimatedRoutes
// keeps mounted, so it shows beside the sheet while it slides), and back to
// the left when leaving.
export function AboutView({ sheet = false }: { sheet?: boolean }) {
  const navigate = useNavigate();
  const isPresent = useIsPresent();
  // The index's description, put back as the sheet starts to close
  // (the index stays mounted, so it doesn't set them again itself). Read
  // during the first render, before usePageMeta below replaces them.
  const [indexMeta] = useState(() =>
    sheet
      ? {
          description: document.querySelector<HTMLMetaElement>('meta[name="description"]')
            ?.content,
        }
      : null,
  );
  usePageMeta(about.columns[0]?.join(" "));
  useEffect(() => {
    if (!indexMeta || isPresent) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta && indexMeta.description !== undefined) meta.content = indexMeta.description;
  }, [indexMeta, isPresent]);
  // Always back to the index, the site's home, wherever About was opened
  // from (the index's logo, or a project's or the list's Contact link).
  const close = () => navigate("/", { replace: true });
  const { state } = useLocation();
  // The index stays mounted under the sheet, so it mustn't scroll while
  // covered; unlocked as soon as the sheet starts sliding away.
  useBodyScrollLock(sheet && isPresent);
  // Like landing on a project, landing here counts as entering the site.
  useEffect(markIntroPlayed, []);
  // Opened from the mobile index (pull, hint or logo tap, usePullToAbout):
  // the index's logo glides from where it sat at the bottom of the screen up
  // into this page's heading, while the grid fades out and the rest of the
  // page fades in around it. Without a recorded position (or with reduced
  // motion) the page just fades in over the index. Read once, so the
  // entrance doesn't change mid-animation.
  const enter = (state as { enter?: string } | null)?.enter;
  const [origin] = useState(() =>
    enter === ABOUT_LIFT_STATE.enter &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? peekLogoOrigin()
      : null,
  );
  const logoRef = useRef<HTMLHeadingElement>(null);
  // Phones: pulling down past the top of the page goes back to the index
  // (usePullToIndex), the reverse of the index's pull up. Let go far enough
  // and the page fades out where it was pulled to, uncovering the index (no
  // sheet sliding off it).
  const pageRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  usePullToIndex(pageRef, isMobile && !sheet, close);
  // FLIP: measure the heading where it rests, then play it from the index
  // logo's spot (offset and scaled from the top-left corner) back to rest.
  // Before paint, so the logo never shows at the top first.
  useLayoutEffect(() => {
    clearLogoOrigin();
    const el = logoRef.current;
    if (!origin || !el) return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    const controls = animate(
      el,
      {
        x: [origin.left - to.left, 0],
        y: [origin.top - to.top, 0],
        scale: [origin.width / to.width, 1],
      },
      LIFT_TRANSITION,
    );
    return () => {
      controls.stop();
      el.style.transform = "";
    };
  }, [origin]);

  return (
    <m.div
      ref={pageRef}
      className={styles.about}
      data-enter={origin ? "lift" : undefined}
      // The sheet is promoted to its own layer up front, so the slide doesn't
      // stutter while the browser sets that up on the first frames.
      style={sheet ? { willChange: "transform" } : undefined}
      // Marks the sheet, so the project page underneath ignores scrolls and
      // swipes made on it (DetailView).
      data-about-sheet={sheet || undefined}
      // Opaque and fixed like the detail page, so it crossfades (or slides)
      // over the grid.
      // The lift needs no entrance of its own: the CSS fades the page in
      // around the gliding logo.
      initial={origin ? false : sheet ? { x: "-100%" } : { opacity: 0 }}
      animate={sheet ? { x: 0 } : { opacity: 1 }}
      exit={
        sheet
          ? { x: "-100%", transition: SHEET_TRANSITION }
          : { opacity: 0, transition: GRID_EXIT_TRANSITION }
      }
      transition={sheet ? SHEET_TRANSITION : GRID_EXIT_TRANSITION}
    >
      {/* Phones: uncovered above the page as it's pulled down past its top
          (usePullToIndex); fades in with the pull. */}
      {isMobile && !sheet && (
        <span className={styles.pullHint} aria-hidden="true">
          Index ↓
        </span>
      )}

      <button
        type="button"
        className={styles.back}
        // The router basename already supplies the deploy subpath. As a
        // sheet, it slides back off the index, which is already there.
        onClick={close}
      >
        Index
      </button>

      {about.columns.map((paragraphs, column) => (
        <m.div
          key={column}
          className={styles.column}
          initial={sheet ? { opacity: 0, x: -SHEET_COLUMN_SHIFT } : false}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            ...SHEET_COLUMN_TRANSITION,
            // In CMS order: the name column (bio) first, then the Impressum.
            delay: SHEET_COLUMN_DELAY + SHEET_COLUMN_STAGGER * column,
          }}
        >
          {column === 0 && (
            <h1 ref={logoRef} className={styles.logo} aria-label="julia schäffler">
              {/* The lighter lettering of the loading screen, on every
                  screen size. */}
              <OverlayMark className={styles.logoSvg} />
            </h1>
          )}

          {paragraphs.length > 0 && (
            // The legal text is German; hyphenation follows this language.
            <div className={styles.text} lang={column === 1 ? "de" : undefined}>
              {paragraphs.map((paragraph, i) =>
                // In the CMS text field, "# Title" marks a heading and "> "
                // a paragraph indented on every line.
                paragraph.startsWith("# ") ? (
                  <h2 key={i} className={styles.heading}>
                    {/* A heading joining two titles with "&" ("Imprint &
                        Privacy Policy") breaks the line after the "&", so
                        each title starts its own line. */}
                    {paragraph
                      .slice(2)
                      .split(/(?<=&)\s+/)
                      .map((part, j) => (
                        <Fragment key={j}>
                          {j > 0 && <br />}
                          {part}
                        </Fragment>
                      ))}
                  </h2>
                ) : paragraph.startsWith("> ") ? (
                  <p key={i} className={`${styles.paragraph} ${styles.block}`}>
                    {paragraph.slice(2)}
                  </p>
                ) : (
                  <p key={i} className={styles.paragraph}>
                    {withNumber(paragraph)}
                  </p>
                ),
              )}
            </div>
          )}

          {column === 0 && (about.education.length > 0 || about.work) && (
            <div className={`${styles.text} ${styles.education}`}>
              {about.education.map((entry, i) => {
                // The first line ("Current", a year) is set like a heading
                // and joined to the rest of the entry with an em dash.
                const [label, ...rest] = entry.split("\n");
                return (
                  <p key={i} className={styles.paragraph}>
                    <span className={styles.entryLabel}>{label}</span>
                    {rest.length > 0 && `—${rest.join(" ")}`}
                  </p>
                );
              })}
              {/* Work experience: set like an education entry, its heading
                  joined to the text with an em dash, a little apart from the
                  education above it. */}
              {about.work && (
                <p className={`${styles.paragraph} ${styles.work}`}>
                  <span className={styles.entryLabel}>{about.work.heading}</span>
                  —{renderRuns(about.work.text, about.work.links)}
                </p>
              )}
            </div>
          )}
        </m.div>
      ))}

      {/* Along the bottom of the viewport: the others (Instagram) in the left
          corner, the email link right after them on desktop (the right corner
          on phones). */}
      {about.links.length > 0 && (
        <ul className={styles.links}>
          {about.links.map((link) => (
            <li
              key={link.url}
              className={link.url.startsWith("mailto:") ? styles.linkRight : undefined}
            >
              <a
                href={link.url}
                target={link.url.startsWith("mailto:") ? undefined : "_blank"}
                rel="noreferrer"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </m.div>
  );
}
