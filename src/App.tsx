import { useEffect } from "react";
import { domAnimation, LazyMotion, MotionConfig } from "framer-motion";
import { BrowserRouter } from "react-router-dom";
import { ProjectsProvider } from "./context/ProjectsContext";
import { AnimatedRoutes } from "./AnimatedRoutes";
import { CornerNav } from "./components/CornerNav";
import { startContrast } from "./utils/contrast";
import { usePageView } from "./hooks/usePageView";

// Counts visits (GoatCounter, live site only). A component of its own, as the
// hook needs the router.
function PageViews() {
  usePageView();
  return null;
}

export default function App() {
  // Black or white text over images, picked from what's behind it.
  useEffect(() => startContrast(), []);

  // Framer Motion's lighter build: components are `m.*` (not `motion.*`) and
  // get only the animation features the site uses (no layout animations or
  // drag), which keeps the first download smaller. `strict` throws on a
  // stray `motion.*`, so a full-size one can't slip back in unnoticed.
  // reducedMotion="user": for visitors who ask their system for reduced
  // motion, every m.* animation drops its movement (the project rise, the
  // switch's waterfall, the About sheet) and keeps only its fades.
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ProjectsProvider>
          <PageViews />
          <CornerNav />
          <AnimatedRoutes />
        </ProjectsProvider>
      </BrowserRouter>
      </MotionConfig>
    </LazyMotion>
  );
}
