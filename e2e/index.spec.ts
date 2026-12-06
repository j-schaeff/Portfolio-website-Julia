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

test("clicking a project opens its page", async ({ page }) => {
  await page.goto("/");
  const p = projects[0];
  await page.locator(`a[data-grid-label][href$="${projectPath(p.slug)}"]`).click();
  await expect(page).toHaveURL(new RegExp(`${projectPath(p.slug)}$`));
  await expect(page.getByRole("heading", { name: p.title }).first()).toBeVisible();
});
