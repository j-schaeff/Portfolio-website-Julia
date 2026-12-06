import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

// Unit tests reuse the site's Vite config, so `virtual:content` resolves to the
// real Markdown and the content checks in src/data/projects.test.ts see exactly
// what the build sees. Browser tests live in e2e/ and run with Playwright.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "node",
      include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    },
  }),
);
