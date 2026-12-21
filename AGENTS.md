# AGENTS.md

Guidance for AI agents (and humans) working in this repo. Read this before making changes.

## What this is

A React + TypeScript + Vite single-page portfolio site. Projects are authored as Markdown files with YAML frontmatter and rendered through two views: a grid and a per-project detail strip. Transitions between them use Framer Motion animations. Strip images aren't clickable (there is no lightbox).

## Commands

```bash
npm run dev      # Vite dev server
npm run build    # tsc (type-check) + vite build → dist/
npm run preview  # preview the production build
npm run sizes    # write a size into any project image that lacks one
npm run media    # make web-sized copies of public/images (also runs before dev/build)
npm run favicons # make the favicon files from the Pages CMS upload (also runs before dev/build)
npm test         # type-check the tests, then Vitest: unit tests + checks on the real content
npm run test:e2e # Playwright smoke tests against dist/ (run `npm run build` first)
```

There is no linter. Checks: the TypeScript compile in `npm run build`, `npm test` and `npm run test:e2e`. The deploy workflow runs all three and **a failing test stops the deploy** (the live site stays on the last good version); `.github/workflows/test.yml` runs them on pull requests.

## Tests

- **Unit tests (Vitest)** sit next to the code as `*.test.ts` (`src/utils/`, `src/data/`, `scripts/assign-sizes.test.ts`). [vitest.config.ts](vitest.config.ts) reuses the Vite config, so `virtual:content` is the real Markdown. They're excluded from `tsconfig.json` (the app has no Node types) and type-checked by `tsconfig.test.json` instead.
- **Content checks** in [src/data/projects.test.ts](src/data/projects.test.ts) run on the real `content/`: unique slugs, a title and at least one image per project, `content/order.md` lists only existing files, and every referenced upload exists in `public/`. A CMS edit that breaks one of these fails the deploy, and the message names the file to fix.
- `src/data/projects.ts` exports `toImage()`, `toProject()` and `sortProjects()` for the tests; `projects` is still the sorted list the app uses. `scripts/assign-sizes.mjs` exports its helpers and only edits files when run as a script.
- **Browser tests (Playwright)** in `e2e/` run Chromium against `vite preview` of `dist/`, as a desktop and a phone (Pixel 7) project, with reduced motion so the intro doesn't slow them. Every test also fails on page errors, console errors and same-origin requests that return 4xx/5xx (a missing image copy, for example). `e2e/switch.spec.ts` (desktop project switching: one switch per scroll, no leftover images, the title never flashing) turns motion back on, since that's what it guards; `e2e/pages.spec.ts` covers About, the logo label, the phone logo never straddling the fold (a sweep of screen sizes), the phone's pull to About, the pager's neighbour-only loading and the theme switch in the focused view. `e2e/content.ts` reads the projects straight from the Markdown. Run `npx playwright install chromium` once locally.

## Architecture

```
src/
  main.tsx                 entry point
  App.tsx                  providers: BrowserRouter → ProjectsProvider
  AnimatedRoutes.tsx       routes: "/" → GridView, "/project/<slug>" → DetailView, "/about" → AboutView, "/list" → ListView; any other path, or a project slug that doesn't exist → NotFoundView (404); old "/project?project=<slug>" links redirect
  routes.ts                DetailView / AboutView / ListView as lazy chunks, preloaded when the browser is idle
  data/projects.ts         loads & parses all Markdown at build time (the data layer)
  data/about.ts            parses content/about.md (bio paragraphs, education, the rich-text work entry + links)
  types/project.ts         Project / ProjectImage / Frontmatter / ImageSize types
  context/
    ProjectsContext.tsx    exposes the parsed projects to the tree
  hooks/
    useProjects.ts         read ProjectsContext
    useBodyScrollLock.ts   lock body scroll (detail page)
    useIsMobile.ts         tracks the mobile breakpoint: ≤560px wide, or a phone held sideways (landscape, ≤500px tall)
    useJustifiedRows.ts    picks the index grid's rows, gives each cell a width, and caps each label short of the next project's
    useRowReveal.ts        logo loading screen + row-by-row reveal on first load
    useFallbackSrc.ts      show a web-sized copy, falling back to the original if it fails
    useNearViewport.ts     whether an element is within a screen of the viewport (grid videos load/play only then)
    usePageMeta.ts         meta description per page during client-side navigation; the tab title always stays "julia schäffler"
    usePullToAbout.ts      mobile index: pulling up past the bottom (the logo) opens About, the logo gliding up into its heading; once the bottom of the logo scrolls into view it plays a short pull by itself once per page load (logo lifts, "About ↑" shows, both settle back), as a hint
    useLogoFold.ts         mobile index: the logo row is either wholly on the first screen (100svh) or wholly below it, never cut by the fold (data-logo="fit" | "below" on the grid)
    usePageView.ts         counts a GoatCounter page view on every route change (live site only)
    usePullToIndex.ts      mobile About, the reverse: pulling down past its top uncovers an "Index ↓" hint and, let go far enough, fades About out to the index
  utils/
    imageSize.ts           clampImageSize() + size (1–5) → grid/strip heights
    slug.ts                filename → URL slug
    media.ts               isVideo() extension check, dropboxDirect() share-link rewrite, optimizedSrc()
    prefetch.ts            prefetchProject(): on hover/touch, warm a project's page chunk + first strip images
    motion.ts              shared transition timings (grid fade, strip rise)
    intro.ts               once-per-page-load flags: logo + reveal intro, desktop scroll hint, list row cascade
    justify.ts             whole-paragraph line breaking (Knuth–Plass) + hyphenation for justified text
    richText.ts            description Markdown → plain text + link offsets; renderRuns() draws the links
    contrast.ts            [data-contrast] text turns black or white from the pixels behind it (started in App); data-contrast="shared" text (upright-phone project pages: Index, caption, arrow, theme switch) is judged together and always takes one colour, via --shared-contrast on <html>; elsewhere the theme switch, and always the List link and desktop arrows, keep the theme colour
  components/
    grid/                  GridView, GridItem, GridImage, InfoBlock, Logo
    detail/                DetailView, ScrollStrip (desktop), ProjectPager (mobile), StripImage, DetailMeta, ProjectHint (desktop up/down project arrows + scroll hint)
    about/                 AboutView
    list/                  ListView (every project as one line: year, title, type; no year on phones)
    NotFoundView.tsx       the 404 page: "404", one line, and a link back to the index
    JustifiedText.tsx      justified paragraph without wide word gaps (detail descriptions)
    ContactLink.tsx        bottom-right "Contact" on the project and list pages (not on phones): opens About over them
    CornerNav.tsx          corner controls: List link top-left (index only; About is the grid's logo) + ThemeToggle top-right
    ThemeToggle.tsx        light/dark switch, saved to localStorage
  styles/                  index.css, variables.css (CSS custom properties)
vite/content.ts            Vite plugin: `virtual:content` (Markdown parsed at build time) + prerendered pages, sitemap, robots, 404
e2e/                       Playwright browser tests (desktop + phone) against the built site
content/projects/*.md      project content (one file per project)
scripts/assign-sizes.mjs   fills missing image sizes (run in the deploy workflow)
scripts/optimize-media.mjs web-sized copies of public/images → public/optimized (gitignored)
scripts/favicons.mjs       favicon.svg/.ico, home-screen icons + site.webmanifest in public/ (gitignored), from content/site.md
content/about.md           About page content (bio + links), editable in Pages CMS
content/order.md           project order ("Project order" list in Pages CMS)
content/site.md            site settings ("Site settings" in Pages CMS): the favicon upload + its dark-mode switch
public/images/             image & video assets
```

Styling is **CSS Modules** (`*.module.css`) plus shared CSS variables in [src/styles/variables.css](src/styles/variables.css). There is no CSS framework.

## How the data layer works ([src/data/projects.ts](src/data/projects.ts))

- All `content/projects/*.md` files are read at **build time** by [vite/content.ts](vite/content.ts), which parses their frontmatter with `gray-matter` in Node and hands it to the app as `virtual:content` (keyed by `/content/projects/<file>.md`). The browser never ships gray-matter. Adding a Markdown file is enough to add a project — no registration step; in dev, any change under `content/` reloads the page.
- `toProject()` turns the frontmatter into `Project` objects, sorted by their position in [content/order.md](content/order.md) — the "Project order" list in Pages CMS, a list of `reference` entries (project file paths) dragged into place. Entries are matched by slug (NFC-normalised, since macOS may store "ä" decomposed); projects not in the list follow, by `year` then `title`, and entries for deleted files are ignored. There is no per-project order field.
- `normalizeSrc()` prefixes stored paths like `public/images/x.jpg` with `import.meta.env.BASE_URL`, producing `/images/x.jpg` locally and `/Portfolio-website-Julia/images/x.jpg` on the GitHub Pages subpath. **Keep this** — relative paths break on the `/project` route, and a hardcoded `/` base breaks the Pages build. Absolute (`http(s)://`, `//`, `data:`) sources pass through untouched.
- Uploaded videos go in an entry's `video` field, not `image`: the CMS `image` field type shows thumbnails but rejects video extensions. Precedence is `videoUrl` → `video` → `image`.
- `videoUrl` on an image entry overrides the uploaded `image`: it lets large videos stream from external hosting (e.g. Dropbox) instead of being committed through the CMS. `dropboxDirect()` rewrites Dropbox share links to a playable form (`raw=1`); such entries are always treated as video.
- **Descriptions** are a Pages CMS `rich-text` field stored as Markdown. `parseDescription()` ([src/utils/richText.ts](src/utils/richText.ts)) keeps only links: `Project.description` is plain text (whitespace collapsed to single spaces) and `descriptionLinks` holds `{ from, to, href }` offsets into it. Other formatting renders as its text. `justifyLines()` gives each `Line` a `from`/`to` range in that text so `JustifiedText` can place the links in its rows; keep the single-space joining in both, or the offsets drift.
- Legacy image entries may be plain strings instead of objects; `toImage()` handles both. Preserve that fallback.
- **Web-sized copies:** the CMS uploads in `public/images/` are often several MB, so components never show them directly. `scripts/optimize-media.mjs` (run by `predev`/`prebuild`, needs `sharp` and `ffmpeg`) writes `<file>.thumb.webp` (600px tall, grid) + `<file>.thumb-s.webp` (300px tall, the grid on phones), `<file>.full.webp` (2400px long edge, detail strip), and for videos `<file>.thumb.mp4` / `<file>.thumb-s.mp4` (600 / 300px tall, silent, bitrate-capped, grid), `<file>.opt.mp4` (1280px, with sound, detail strip) + `<file>.poster.webp` / `<file>.poster-s.webp` into `public/optimized/`. Work is skipped by content hash (`.manifest.json`), and the deploy workflow installs ffmpeg and caches the folder (without ffmpeg every video falls back to its full-size upload). `toImage()` fills `ProjectImage.thumb`/`thumbSmall`/`full`/`poster`/`posterSmall` (GridItem uses the `Small` ones when `useIsMobile()`) (for videos `thumb` is `thumb.mp4`, `full` is `opt.mp4`) via `optimizedSrc()`; `src` stays the original, and `useFallbackSrc()` switches to it if a copy fails to load. External sources (`videoUrl`) and SVGs have no copies and pass through unchanged. If you change the file naming, update both the script and `optimizedSrc()`. The script also writes each copy's aspect ratio to `src/generated/media-aspects.json` (gitignored); `toImage()` sets it as `ProjectImage.aspect`, so the index lays out its rows before any image loads. Media without one (external `videoUrl`s) is measured on load instead.

## Key conventions & gotchas

- **Index loading / performance:** the grid's first 8 cells load eagerly (the first 3 with `fetchpriority="high"`), the rest with `loading="lazy"` (`gridPriority()` in `GridItem.tsx`; images without a build-time `aspect` stay eager, since the layout must measure them). The prerendered `index.html` preloads those first 3 cells' copies (phone or desktop size by media query, posters for videos) and the labels' A2Z Faucet weight (not the List link's Ultra, which would compete with the images on a phone), so they download alongside the script; keep `PRELOAD_CELLS` in [vite/content.ts](vite/content.ts) in step with `HIGH_PRIORITY_CELLS`. Fonts are WOFF2. Framer Motion runs as `LazyMotion` + `domAnimation` (App.tsx, `strict`) inside `MotionConfig reducedMotion="user"`, so visitors who ask for reduced motion get every `m.*` animation's fades without its movement: write `m.div`, never `motion.div`, and layout/drag animations would need `domMax`.
- **Prerendered pages / SEO:** after `vite build`, [vite/content.ts](vite/content.ts) writes `about.html`, `list.html` and `project/<slug>.html` next to `index.html` (GitHub Pages serves `/about` from `about.html` with a 200), each with its own description, share-preview title (og:title; the `<title>` is always the site name), canonical, Open Graph image, JSON-LD, a `modulepreload` for its route chunk, and a visually hidden crawlable copy of its text inside `#root` (About: bio + education only, not the legal columns) (React replaces it on mount). It strips comments from the template, and also writes `sitemap.xml`, `robots.txt` (blocking AI/dataset crawlers like CCBot and GPTBot) and `404.html` (noindex SPA fallback, with the 404 message in `#root` for visitors without JavaScript). The origin comes from `SITE_URL` in [vite.config.ts](vite.config.ts). It reads the Markdown itself rather than `src/data/projects.ts`, so a new field that should reach search engines needs adding there too. Slugs come from `slugFromPath()`, so renaming a project file changes its URL.
- **Analytics:** GoatCounter, loaded by index.html only on juliaschaeffler.com (`no_onload`; `usePageView` counts every route, the first included). It sets no cookies, so the site needs no consent banner; the About page's Datenschutz paragraph names it. Don't add a tracker that sets cookies without adding consent first. `e2e/privacy.spec.ts` serves the build under the live hostname to check the counts and that no cookies are set.
- **Routing:** project pages are `/project/<slug>`; switching projects replaces the URL in place. `<Routes>` is keyed `"/project"` for every project so DetailView stays mounted across switches — keep that, or the rise replays and the pager resets.

- **Grid → detail transition:** the grid fades out quickly while the detail page (fixed over the viewport, so it's in place during the `mode="sync"` crossfade) plays a staggered rise: each strip image slides up from below, then the metadata fades in. Timings live in [src/utils/motion.ts](src/utils/motion.ts). On desktop each project switch plays out, then in (`SWITCH_*` in motion.ts): image by image, left to right, the old images fade and lift away in the scroll direction (per-image exits, direction from the AnimatePresence `custom`), then the new ones play the rise from the opposite side, while the metadata just swaps to the new text; on phones (ProjectPager) it plays only on the first render. The logo loading screen + row-by-row reveal play once per page load (each image grows in, then its title and type slide in 24px from the left); the logo waits only for the media of the first two on-screen rows and for the first row to reveal; every other on-screen cell grows in once its own media has loaded (`data-ready`), and cells below the fold reveal with the last visible one and finish loading afterwards. The stagger is capped (`TOTAL_STAGGER_MS`), so a phone's ~20 cells step faster rather than taking longer, and grid videos only start loading once the logo has gone. They play on first entry or refresh, tracked by [src/utils/intro.ts](src/utils/intro.ts); returning to the index from a project just fades the grid in. On phones, pulling up past the bottom of the index lifts the grid (`--pull` CSS variable) and uncovers an "About ↑" hint under the logo (once the bottom of the logo scrolls into view, once per page load, the page plays this by itself as a hint: `data-pull="tease"`, `TEASE_*` in motion.ts; scrolling and touches don't interrupt it, only a real pull takes over; with reduced motion only the hint fades); letting go past the threshold (or tapping the hint or the logo) navigates with `ABOUT_LIFT_STATE`: `liftLogo()` records the index logo's on-screen rect and hides it, and AboutView plays its own logo from that spot up into its heading (a FLIP via framer's `animate()`, `LIFT_TRANSITION`) while the grid fades out and the rest of About fades in (`data-enter="lift"` in its CSS). Without a recorded rect (or with reduced motion) About just fades in. On phones neither direction slides About like a sheet over the index: it fades in and out. About's logo uses the loading screen's lighter `OverlayMark` lettering on every screen size. On wider screens, clicking the index's logo opens About as a side sheet (`ABOUT_SHEET_STATE` in [src/utils/motion.ts](src/utils/motion.ts)): a full-screen page that slides out from the left edge, left to right, while the index stays mounted underneath, so it shows beside the sheet as it slides (AnimatedRoutes keeps rendering `/` for the page routes and plays `<AboutView sheet />` in a separate AnimatePresence layer; the index's scrolling is locked while covered). Its Index button slides it back to the left, uncovering the index. A reload on `/about` (the page load's first location) shows About as a whole page instead. The project and list pages have a "Contact" link in the bottom-right corner (desktop/tablet only) ([src/components/ContactLink.tsx](src/components/ContactLink.tsx)) that opens About the same way, adding `from` (its own path) to the state: as a sheet, that page stays mounted underneath instead of the index (`aboutOrigin()` in motion.ts; DetailView ignores wheel/swipes on `[data-about-sheet]`), and About's top-left button is still "Index" and always goes to the index, the site's home. Phones (sideways ones too) have no Contact link.
- **Image sizing:** width follows the image's natural aspect ratio; only height scales, via a size (1–5) → `imageHeight()`. On the index the size cascades per project (`gridImageHeight(rank)`): the first grid image is 5, each next one a step smaller down to 1, restarting for every project. The `size` field only drives the detail strip. Shared transition timings (the `[0.22, 1, 0.36, 1]` easing, `ZOOM_TRANSITION` at 0.6s, the rise) live once in [src/utils/motion.ts](src/utils/motion.ts). Every image stores an explicit `size` in its frontmatter. New images saved without one are filled by [scripts/assign-sizes.mjs](scripts/assign-sizes.mjs) (`npm run sizes`), which the deploy workflow runs and commits back to `main`: a slug-seeded mix of 2–5 where no two neighbours match. Existing 1–5 values are never touched, so after that they are adjusted by hand in the CMS. Until the fill lands, `clampImageSize()` renders a missing size as 3.
- **Mobile detail (ProjectPager):** the strip holds only media; the first image fills the screen, cropped (`object-fit: cover`) around its `focus` value ("Crop focus" in the CMS, 0–100 across, default 50), and in the focused view it uncrops by easing its width and height together (needs a build-time `aspect`; without one it keeps its natural width). Tapping an image opens the project's focused view: every image eases (a CSS height transition, with the strip scrolled in step each frame) to one shared height, `detailFocusHeight()` in [src/utils/imageSize.ts](src/utils/imageSize.ts) (the `--focus-h` CSS variable: 60svh, 55svh on a sideways phone; shrunk to the screen width for wide images), and the description + type/year fade in under the title in the bottom caption, which glides up to make room. Tapping again or moving to another project closes it. The focused caption's `max-height` in `ProjectPager.module.css` reads the same variable.
- **Sideways phones** (landscape, ≤500px tall) get the mobile layout everywhere — the `@media` blocks repeat `useIsMobile`'s query (and `MOBILE_MEDIA` / `DESKTOP_MEDIA` in [vite/content.ts](vite/content.ts) for the preloads), so change them together. With the extra width, index rows take up to 6 images, the logo row stops at 40% of the height, and the loading screen keeps its unrotated logo. On project pages the pager's swipes, nudge and loop stay, but each page shows the desktop layout: a strip over two thirds of the height (desktop image sizing, no full-screen first image) and the desktop metadata band beneath it (`MetaContent` from `DetailMeta.tsx`, `.paged` in its CSS), always visible, so tap-to-focus is off there. The ↓ next arrow sits bottom-left and the theme switch always shows.
- **Video support:** assets can be video; use `isVideo(src)` rather than assuming `<img>`. On the index, a video with a poster is shown as a poster `<img>` (always eager, with the image cells' `fetchpriority`, so index.html's preloads apply) under a `<video>` that stays transparent until it's playing and has painted a frame, then fades in (`data-showing`, GridImage); a `<video poster>` loaded late and left a grey box. The video doesn't load or play until the reveal starts and it's within a screen of the viewport (`useNearViewport`, `preload="none"` until then; it pauses again once scrolled well past); the loading screen waits on the poster image instead. A video can be an uploaded file or an external `videoUrl` (see the data layer above) — by the time it reaches a component the source is already resolved into `ProjectImage.src` with `isVideo` set, so components don't need to know which it was. An entry's `start` ("Video start", seconds) makes the video open there and loop back to that point instead of 0:00: [src/hooks/useLoopFrom.ts](src/hooks/useLoopFrom.ts) handles it, and such videos drop the native `loop` attribute.
- **Favicon:** set in Pages CMS under "Site settings" (`content/site.md`, an svg or png in `public/images/uploads/`). `scripts/favicons.mjs` (predev/prebuild) writes every favicon file into `public/` (gitignored, so don't edit them there): the svg as uploaded, plus, unless `faviconDarkMode` is off, a style that turns its filled shapes light under `prefers-color-scheme: dark`; an ICO and the iOS/Android icons rasterised from it. index.html's links carry `?v=__FAVICON_V__`, which the content plugin's `transformIndexHtml` swaps for a hash of those files, so a new upload gets past browsers' favicon cache. A missing upload fails `scripts/favicons.test.ts` (and so the deploy).
- **CMS coupling:** [.pages.yml](.pages.yml) defines the content schema for Pages CMS. If you add/rename a frontmatter field, update `.pages.yml`, the `Frontmatter` type, and `toProject()` together, or the CMS and the site will drift. Project order lives in `content/order.md`, not in the project files; renaming a project's file means updating its entry there (it otherwise drops to the end).

## Deployment

Pushing to `main` deploys to **GitHub Pages** ([.github/workflows/](.github/workflows/)), served at the custom domain `juliaschaeffler.com` (set in the repo's Pages settings, DNS at GoDaddy). Because of the custom domain the build uses the default `/` base (see `base` in [vite.config.ts](vite.config.ts)); the build itself writes `404.html` for the SPA fallback (see Prerendered pages above). If you change the `base` handling, keep it in sync with `normalizeSrc()`, which relies on `import.meta.env.BASE_URL`. Removing the custom domain would require `DEPLOY_BASE=/Portfolio-website-Julia/` again.

After deploying, the workflow's `verify` job runs [scripts/verify-deploy.mjs](scripts/verify-deploy.mjs): every file of the deployed artifact must be served by the live site at its built length (Pages once reported success while serving ~200 files, `index.html` and the main script among them, as empty). A failure lists the files; re-running the deploy job publishes again. Run it by hand with `node scripts/verify-deploy.mjs dist`.

The site was hosted on Netlify earlier; that setup (and `netlify.toml`) has been removed.

Content edits usually come through Pages CMS (which commits to `main`). Be deliberate about committing/pushing — every push to `main` ships to production.

## Working norms

- Match the surrounding code style; keep the explanatory comments — they capture non-obvious reasoning (e.g. why `normalizeSrc` exists).
- Run `npm run build` before considering a change done.
- Don't commit or push unless asked.
