import { test as base, expect } from "@playwright/test";

// Every test fails on uncaught page errors, console errors or failed
// same-origin requests (a missing image, a broken chunk).
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (err) => problems.push(`page error: ${err.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") problems.push(`console error: ${msg.text()}`);
      });
      page.on("response", (res) => {
        if (res.url().startsWith(baseURL!) && res.status() >= 400) problems.push(`${res.status()} ${res.url()}`);
      });
      await use(problems);
      expect(problems, problems.join("\n")).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
