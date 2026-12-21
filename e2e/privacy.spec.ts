import { expect, test } from "./fixtures";
import { projectPath, projects } from "./content";

// Visit counting: GoatCounter, which sets no cookies (index.html,
// usePageView.ts). It only runs on the live hostname, so these tests serve the
// local build under juliaschaeffler.com and stand in for GoatCounter's script.

const LIVE = "https://juliaschaeffler.com";

test.beforeEach(async ({ page, baseURL }) => {
  // The live site's address, answered by the local preview server.
  await page.route(`${LIVE}/**`, async (route) => {
    const url = route.request().url().replace(LIVE, baseURL!);
    await route.fulfill({ response: await route.fetch({ url }) });
  });
  // count.js: record each count instead of sending it.
  await page.route("https://gc.zgo.at/count.js", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.goatcounter.count = (v) => (window.__counts = window.__counts || []).push(v.path);",
    }),
  );
});

const counts = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __counts?: string[] }).__counts ?? []);

test("every page is counted once, including moves inside the app", async ({ page }) => {
  const sample = projects[0];
  await page.goto(`${LIVE}/`);
  await expect.poll(() => counts(page)).toEqual(["/"]);

  await page.locator(`a[href$="${projectPath(sample.slug)}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`${projectPath(sample.slug)}$`));
  await expect.poll(() => counts(page)).toEqual(["/", projectPath(sample.slug)]);

  await page.goBack();
  await expect.poll(() => counts(page)).toEqual(["/", projectPath(sample.slug), "/"]);
});

test("the site sets no cookies and loads no Google Analytics", async ({ page, context }) => {
  const requested: string[] = [];
  page.on("request", (req) => requested.push(req.url()));
  await page.goto(`${LIVE}/`);
  await expect.poll(() => counts(page)).toEqual(["/"]);
  await page.goto(`${LIVE}/about`);
  await expect.poll(() => counts(page)).toEqual(["/about"]);

  expect(await context.cookies()).toEqual([]);
  expect(requested.filter((u) => /googletagmanager|google-analytics/.test(u))).toEqual([]);
});
