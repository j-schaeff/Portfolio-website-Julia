import { expect, test } from "./fixtures";
import { projectPath, projects } from "./content";

test("index shows a link to every project", async ({ page }) => {
  await page.goto("/");
  for (const p of projects) {
    await expect(page.locator(`a[href$="${projectPath(p.slug)}"]`).first()).toBeAttached();
  }
  await expect(page.locator("[data-grid-cell]").first()).toBeVisible();
});

test("index images load", async ({ page }) => {
  await page.goto("/");
  const img = page.locator("[data-grid-cell] img").first();
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
});

test("index videos show their poster as an image, loaded with the page", async ({ page }) => {
  // A <video poster> loads late and at low priority, leaving a grey box; the
  // grid shows the poster as an <img> under the video instead (GridImage).
  await page.goto("/");
  const cells = page.locator("[data-grid-cell]:has(video)");
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const poster = cells.nth(i).locator("img");
    await expect(poster).toHaveAttribute("src", /\.poster(-s)?\.webp$/);
    await expect(poster).toHaveAttribute("loading", "eager");
    await expect
      .poll(() => poster.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  }
});

test("clicking a project opens its page", async ({ page }) => {
  await page.goto("/");
  const p = projects[0];
  await page.locator(`a[data-grid-label][href$="${projectPath(p.slug)}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${projectPath(p.slug)}$`));
  await expect(page.getByRole("heading", { name: p.title }).first()).toBeVisible();
});
