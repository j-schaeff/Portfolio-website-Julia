import { expect, test } from "./fixtures";
import { projects } from "./content";

test("logo opens About, Index closes it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About" }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: "julia schäffler" })).toBeVisible();
  await page.getByRole("button", { name: "Index" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("List shows every project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "List" }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.locator("[data-row]")).toHaveCount(projects.length);
  for (const p of projects) await expect(page.locator("[data-row]", { hasText: p.title }).first()).toBeVisible();
  await page.getByRole("button", { name: "Index" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("the theme switch flips the theme and remembers it", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  const before = await html.getAttribute("data-theme");
  await page.getByRole("button", { name: /^Switch to (light|dark) mode$/ }).click();
  const after = await html.getAttribute("data-theme");
  expect(after).not.toBe(before);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", after!);
});
