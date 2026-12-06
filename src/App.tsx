import { useEffect } from "react";
import { domAnimation, LazyMotion } from "framer-motion";
import { BrowserRouter } from "react-router-dom";
import { ProjectsProvider } from "./context/ProjectsContext";
import { AnimatedRoutes } from "./AnimatedRoutes";
import { CornerNav } from "./components/CornerNav";
import { startContrast } from "./utils/contrast";

export default function App() {
  // Black or white text over images, picked from what's behind it.
  useEffect(() => startContrast(), []);

  // Framer Motion's lighter build: components are `m.*` (not `motion.*`) and
  // get only the animation features the site uses (no layout animations or
  // drag), which keeps the first download smaller. `strict` throws on a
  // stray `motion.*`, so a full-size one can't slip back in unnoticed.
  return (
    <LazyMotion features={domAnimation} strict>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ProjectsProvider>
          <CornerNav />
          <AnimatedRoutes />
        </ProjectsProvider>
      </BrowserRouter>
    </LazyMotion>
  );
}
