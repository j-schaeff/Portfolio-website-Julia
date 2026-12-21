import { Link, useLocation } from "react-router-dom";
import { useIsMobile } from "../hooks/useIsMobile";
import { ABOUT_SHEET_STATE, type AboutState } from "../utils/motion";
import styles from "./ContactLink.module.css";

// "Contact" in the bottom-right corner of the project and list pages: opens
// About the way the index's logo does, sliding out from the left as a sheet
// over this page, which stays mounted underneath (AnimatedRoutes). `from`
// tells About where it was opened (its List/Index button). Inside the page
// itself, so the sheet slides over it like the rest. Not on phones (sideways
// ones included), which have no Contact link.
export function ContactLink() {
  // The page's own location: AnimatedRoutes hands its pages the one they
  // show, so this stays the project's or list's path under the sheet.
  const { pathname } = useLocation();
  const isMobile = useIsMobile();
  if (isMobile) return null;
  const state: AboutState = { ...ABOUT_SHEET_STATE, from: pathname };

  return (
    <Link to="/about" state={state} className={styles.contact}>
      Contact
    </Link>
  );
}
