import { Suspense, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Navigate, Routes, Route, useLocation, useParams, useSearchParams } from "react-router-dom";
import { GridView } from "./components/grid/GridView";
import { NotFoundView } from "./components/NotFoundView";
import { AboutView, DetailView, ListView, preloadRoutes } from "./routes";
import { useProjects } from "./hooks/useProjects";
import { ABOUT_SHEET_STATE, aboutOrigin, type AboutState } from "./utils/motion";

// Old links were /project?project=<slug>; send them to /project/<slug>.
function LegacyProject() {
  const [params] = useSearchParams();
  const { projects } = useProjects();
  const slug = params.get("project") ?? projects[0]?.slug;
  return <Navigate to={slug ? `/project/${encodeURIComponent(slug)}` : "/"} replace />;
}

// A project link whose project doesn't exist (renamed or deleted) shows the
// 404 page rather than quietly opening another project.
function ProjectRoute() {
  const { slug } = useParams();
  const { projects } = useProjects();
  if (!projects.some((project) => project.slug === slug)) return <NotFoundView />;
  return (
    <Suspense fallback={null}>
      <DetailView />
    </Suspense>
  );
}

export function AnimatedRoutes() {
  const location = useLocation();
  // About opened from the index's logo is a full-screen sheet that slides
  // over the index, which stays mounted underneath, so it shows beside the
  // sheet while it slides in and out: the pages below go on showing "/"
  // while About plays as a layer of its own. Opened from a project or the
  // list (ContactLink), the same, with that page underneath instead. Not on
  // the page load's first location (a reload keeps the history state), where
  // there is no page to show under it yet: there About is a whole page.
  const [firstKey] = useState(location.key);
  const sheetOpen =
    location.pathname === "/about" &&
    (location.state as AboutState | null)?.enter === ABOUT_SHEET_STATE.enter &&
    location.key !== firstKey;
  const pageLocation = sheetOpen
    ? { ...location, pathname: aboutOrigin(location.state) }
    : location;
  // Every project shares one key, so switching projects keeps the same
  // DetailView (its rise plays once, the pager keeps its place) while moving
  // between pages still crossfades.
  const routeKey = pageLocation.pathname.startsWith("/project/")
    ? "/project"
    : pageLocation.pathname;

  // Fetch the other pages' code once the browser is idle, so following a link
  // never waits on the network.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(preloadRoutes);
    return () => cancel(id);
  }, []);

  return (
    <>
      <AnimatePresence mode="sync">
        <Routes location={pageLocation} key={routeKey}>
          <Route path="/" element={<GridView />} />
          <Route path="/project" element={<LegacyProject />} />
          <Route path="/project/:slug" element={<ProjectRoute />} />
          <Route path="/about" element={<Suspense fallback={null}><AboutView /></Suspense>} />
          <Route path="/list" element={<Suspense fallback={null}><ListView /></Suspense>} />
          {/* Any other address: the 404 page, with a link back to the index. */}
          <Route path="*" element={<NotFoundView />} />
        </Routes>
      </AnimatePresence>
      {/* The side sheet: slides in over the index and back off it. */}
      <AnimatePresence>
        {sheetOpen && (
          <Suspense key="about-sheet" fallback={null}>
            <AboutView sheet />
          </Suspense>
        )}
      </AnimatePresence>
    </>
  );
}
