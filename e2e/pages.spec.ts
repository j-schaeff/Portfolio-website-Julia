import type { CDPSession, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { projectPath, projects, sample } from "./content";

// The About page, the index logo's label, the phone's pull to About, the
// phone pager's loading and theme switch, and a sweep of every page.

test("every project page loads without errors", async ({ page }) => {
  // The fixture fails the test on any page error, console error or missing file.
  for (const p of projects) {
    await page.goto(projectPath(p.slug));
    await expect(page.getByRole("heading", { name: p.title }).first()).toBeAttached();
  }
});

test("About lists the work experience after the education", async ({ page, isMobile }) => {
  await page.goto("/about");
  const work = page.getByText("Then & now", { exact: true });
  await expect(work).toBeVisible();
  if (isMobile) {
    // The first screen is the bio and experience; the Impressum starts below it.
    // Found by its place (the German legal column), not its wording, which
    // is edited in the CMS ("Impressum", now "Imprint & Privacy Policy").
    const impressum = page.locator('[lang="de"] h2').first();
    const top = (await impressum.boundingBox())!.y;
    expect(top).toBeGreaterThan(page.viewportSize()!.height);
  }
});

test("the index logo is labelled About on desktop only", async ({ page, isMobile }) => {
  await page.goto("/");
  const logo = page.getByRole("link", { name: "About" }).first();
  await logo.scrollIntoViewIfNeeded();
  const label = logo.getByText("About", { exact: true });
  if (isMobile) {
    await expect(label).toBeHidden();
    return;
  }
  await expect(label).toBeVisible();
  // It sits above the logo.
  const l = (await label.boundingBox())!;
  const mark = (await logo.locator("svg").boundingBox())!;
  expect(l.y + l.height).toBeLessThanOrEqual(mark.y);
  await label.click();
  await expect(page).toHaveURL(/\/about$/);
});

// The Contact link in the bottom-right corner of the project and list pages
// opens About as a sheet over the page, which stays where it was underneath.
// Phones have none.
for (const from of ["project", "list"] as const) {
  test(`Contact on the ${from} page opens About, whose Index goes home`, async ({ page, isMobile }) => {
    const path = from === "project" ? projectPath(sample.slug) : "/list";
    await page.goto(path);
    const contact = page.getByRole("link", { name: "Contact" });
    // Phones have no Contact link.
    if (isMobile) {
      await expect(page.locator("[data-row], h1, h2").first()).toBeAttached();
      await expect(contact).toHaveCount(0);
      return;
    }
    const box = (await contact.boundingBox())!;
    const viewport = page.viewportSize()!;
    // Bottom-right corner.
    expect(box.x + box.width).toBeGreaterThan(viewport.width - 40);
    expect(box.y + box.height).toBeGreaterThan(viewport.height - 40);
    await contact.click();
    await expect(page).toHaveURL(/\/about$/);
    // The page stays mounted under the sheet.
    await expect(page.locator("[data-about-sheet]")).toBeVisible();
    if (from === "project") {
      await expect(page.getByRole("heading", { name: sample.title }).first()).toBeAttached();
    }
    // About's Index always goes home. The last one: on a project the page's
    // own Index is still underneath.
    await page.getByRole("button", { name: "Index", exact: true }).last().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("[data-about-sheet]")).toHaveCount(0);
  });
}

test.describe("phone", () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, "phone layout only"));

  async function touchDrag(cdp: CDPSession, x: number, from: number, to: number, steps = 12) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from }] });
    for (let i = 1; i <= steps; i++) {
      const y = from + ((to - from) * i) / steps;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  async function atBottom(page: Page) {
    await page.goto("/");
    await page.getByRole("link", { name: "About" }).first().waitFor();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
  }

  test("pulling up past the bottom of the index opens About", async ({ page }) => {
    await atBottom(page);
    const cdp = await page.context().newCDPSession(page);
    await touchDrag(cdp, 200, 600, 400);
    await expect(page).toHaveURL(/\/about$/);
  });

  test("a short pull springs back without opening About", async ({ page }) => {
    await atBottom(page);
    const cdp = await page.context().newCDPSession(page);
    await touchDrag(cdp, 200, 600, 570);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/$/);
  });

  test("reaching the logo plays the About hint once by itself", async ({ page }) => {
    // usePullToAbout's teaser: "About ↑" shows under the logo, then goes.
    await atBottom(page);
    const grid = page.locator("main[data-pull]");
    await expect(grid).toHaveAttribute("data-pull", "tease");
    await expect(page.getByRole("link", { name: "About ↑" })).toBeVisible();
    // Scrolling away doesn't cut it short.
    await page.evaluate(() => window.scrollBy(0, -200));
    await page.waitForTimeout(200);
    await expect(grid).toHaveAttribute("data-pull", "tease");
    await expect(grid).toHaveCount(0, { timeout: 5000 });
    // Not again in the same page load.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(1500);
    await expect(grid).toHaveCount(0);
  });

  test("the logo is back where it was once the About hint has played", async ({ page }) => {
    // With motion: the hint lifts the page. If that made the page count as
    // shorter, the browser would pull the scroll up to match and the logo
    // would end cut off by the bottom of the screen.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Short enough that the logo sits below the first screen (scrolled to).
    await page.setViewportSize({ width: 412, height: 700 });
    await page.goto("/");
    const logo = page.getByRole("link", { name: "About" }).first();
    await logo.waitFor({ timeout: 15000 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const before = (await logo.boundingBox())!.y;
    const grid = page.locator("main[data-pull]");
    await expect(grid).toHaveAttribute("data-pull", "tease");
    await expect(grid).toHaveCount(0, { timeout: 5000 });
    await page.waitForTimeout(100);
    expect((await logo.boundingBox())!.y).toBeCloseTo(before, 0);
  });

  test("the index logo is never cut off by the bottom of the first screen", async ({ page }) => {
    // Phone rows are one fixed height, so at some screen heights the page
    // ends just past the fold. The logo must then be wholly on the first
    // screen or wholly below it (useLogoFold), at any phone size.
    await page.goto("/");
    const logo = page.getByRole("link", { name: "About" }).first();
    await logo.waitFor();
    const cut: string[] = [];
    for (const width of [360, 393, 430, 540]) {
      for (let height = 480; height <= 1000; height += 20) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(80);
        const box = await logo.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, screen: window.innerHeight };
        });
        if (box.top < box.screen - 1 && box.bottom > box.screen + 1) cut.push(`${width}×${height}`);
      }
    }
    expect(cut, "screen sizes where the logo straddles the fold").toEqual([]);
  });

  test("pulling down at the top of About goes back to the index", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByText("Then & now", { exact: true })).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    await touchDrag(cdp, 200, 300, 500);
    await expect(page).toHaveURL(/\/$/);
  });

  test("a short pull down on About springs back", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByText("Then & now", { exact: true })).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    await touchDrag(cdp, 200, 300, 330);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/about$/);
  });

  test("pulling down further down About only scrolls it back up", async ({ page }) => {
    await page.goto("/about");
    await expect(page.getByText("Then & now", { exact: true })).toBeVisible();
    // Scroll About's own scroller down a little, then drag down by less than that.
    const scroller = page.locator("[class*=about]").first();
    await scroller.evaluate((el) => (el.scrollTop = 400));
    const cdp = await page.context().newCDPSession(page);
    await touchDrag(cdp, 200, 300, 450);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/about$/);
  });

  test("opening a project loads only it and its neighbours", async ({ page }) => {
    await page.goto(projectPath(sample.slug));
    await page.waitForTimeout(1000);
    const offenders = await page.evaluate(() => {
      const pages = [...document.querySelectorAll<HTMLElement>("section[data-project-slug]:not([data-copy])")];
      const slugs = pages.map((p) => p.dataset.projectSlug!);
      const active = decodeURIComponent(location.pathname.split("/").pop()!);
      const i = slugs.indexOf(active);
      const n = slugs.length;
      const near = new Set([slugs[(i - 1 + n) % n], active, slugs[(i + 1) % n]]);
      return [...document.querySelectorAll<HTMLElement>("section[data-project-slug]")]
        .filter((p) => !near.has(p.dataset.projectSlug!))
        .filter((p) => p.querySelector("img[src], video[src]"))
        .map((p) => p.dataset.projectSlug);
    });
    expect(offenders).toEqual([]);
  });

  test("the theme switch shows in the focused view and hides on the full-screen image", async ({ page }) => {
    await page.goto(projectPath(sample.slug));
    const html = page.locator("html");
    const toggle = page.getByRole("button", { name: /^Switch to (light|dark) mode$/ });
    await expect(html).toHaveAttribute("data-hide-theme-switch", "");
    await expect(toggle).toBeHidden();

    const title = page.getByRole("button", { name: sample.title, expanded: false });
    await title.click();
    await expect(html).not.toHaveAttribute("data-hide-theme-switch", "");
    await expect(toggle).toBeVisible();

    await page.getByRole("button", { name: sample.title, expanded: true }).click();
    await expect(html).toHaveAttribute("data-hide-theme-switch", "");
  });
});
