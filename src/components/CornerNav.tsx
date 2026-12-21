import { Link, useLocation } from "react-router-dom";
import { useIsLandscapePhone, useIsMobile } from "../hooks/useIsMobile";
import { ThemeToggle } from "./ThemeToggle";
import { aboutOrigin } from "../utils/motion";
import styles from "./CornerNav.module.css";

// Corner controls: the List link top-left (index page only; the list has an
// "Index" button in the same spot, so the two switch between the views) and
// the theme switch top-right. About is reached through the logo at the end of
// the grid (LogoCell). The List link stays mounted under About (hidden from
// keyboard and screen readers there), below the page itself, so the About
// sheet slides over it and uncovers it again like the rest of the index,
// instead of it popping in on top while About's Index button slides away.
export function CornerNav() {
  const { pathname, state } = useLocation();
  // Under About: only when it was opened over the index (not over a project
  // or the list, from their Contact link).
  const showList = pathname === "/" || (pathname === "/about" && aboutOrigin(state) === "/");
  const isMobile = useIsMobile();
  const isLandscapePhone = useIsLandscapePhone();
  // On an upright phone's project page the switch sits over the images, in
  // the one colour it shares with Index and the caption (utils/contrast.ts).
  const sharesColor =
    isMobile && !isLandscapePhone && pathname.startsWith("/project/");

  return (
    <>
      {showList && (
        <Link
          to="/list"
          className={`${styles.item} ${styles.left} ${styles.list}`}
          aria-hidden={pathname === "/about" || undefined}
          tabIndex={pathname === "/about" ? -1 : undefined}
        >
          List
        </Link>
      )}
      <ThemeToggle
        className={`${styles.item} ${styles.right}`}
        sharesColor={sharesColor}
      />
    </>
  );
}
