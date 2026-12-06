import { defineConfig, devices } from "@playwright/test";

// Browser smoke tests against the production build (`npm run build` first),
// served by `vite preview`, which, like GitHub Pages, serves /about from
// about.html and /project/<slug> from project/<slug>.html.
const PORT = 4173;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Skips the long intro and transitions, so tests don't wait on them.
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
  },
  // Chromium only, so CI downloads a single browser.
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
