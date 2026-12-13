import { useEffect } from "react";

const SITE = "julia schäffler";
// Keep in step with index.html and vite/content.ts.
export const SITE_DESCRIPTION =
  "At the intersection of food and design. Art direction, graphic & web design and creative culinary concepts.";

// Keeps the description in step with the page as the app moves between
// routes. The tab title is always the site's name, whatever the page (a
// deliberate choice; share previews still name the page via og:title in the
// prerendered HTML, vite/content.ts, which starts each page with the same
// values).
export function usePageMeta(description?: string) {
  useEffect(() => {
    document.title = SITE;
    if (description === undefined) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta) meta.content = description.length > 160 ? description.slice(0, 159) + "…" : description;
  }, [description]);
}
