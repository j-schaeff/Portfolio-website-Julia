import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// GoatCounter's script (index.html, live site only) sets this up; `count`
// appears once count.js has loaded.
declare global {
  interface Window {
    goatcounter?: {
      no_onload?: boolean;
      count?: (vars: { path: string }) => void;
    };
  }
}

// Counts a page view with GoatCounter on every route change, the first page
// included: the app moves between pages without reloading (pushState), which
// count.js can't see on its own, so index.html turns its own count off. Each
// project switch changes the URL, so it counts as a view of that project; a
// 404 counts under the missing path, which shows broken links. On other hosts
// (dev, preview, tests) the script isn't loaded and this does nothing.
export function usePageView() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!window.goatcounter) return;
    const send = () => window.goatcounter?.count?.({ path: pathname });
    if (window.goatcounter.count) {
      send();
      return;
    }
    // Still loading: count once it's there. Not cancelled on a quick page
    // change, since the visitor did see this page.
    document
      .querySelector("script[data-goatcounter]")
      ?.addEventListener("load", send, { once: true });
  }, [pathname]);
}
