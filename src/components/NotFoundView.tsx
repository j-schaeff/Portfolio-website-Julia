import { m } from "framer-motion";
import { Link } from "react-router-dom";
import { GRID_EXIT_TRANSITION } from "../utils/motion";
import { usePageMeta } from "../hooks/usePageMeta";
import styles from "./NotFoundView.module.css";

// Any address the site doesn't have, including a project link whose project
// is gone (AnimatedRoutes). Kept to the site's own type: the small spaced
// sans label, one serif line, and a link back to the index set like the
// About page's links. Fades in and out like the other pages.
export function NotFoundView() {
  usePageMeta();
  return (
    <m.main
      className={styles.page}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={GRID_EXIT_TRANSITION}
    >
      <div className={styles.block}>
        <h1 className={styles.label}>404</h1>
        <p className={styles.text}>This page doesn’t exist, or it has moved.</p>
        <Link to="/" replace className={styles.link}>
          Back to the index
        </Link>
      </div>
    </m.main>
  );
}
