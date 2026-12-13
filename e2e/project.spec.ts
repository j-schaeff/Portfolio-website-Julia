import { expect, test } from "./fixtures";
import { projectPath, projects, sample } from "./content";

test("a project page loads directly", async ({ page }) => {
  await page.goto(projectPath(sample.slug));
  await expect(page.getByRole("heading", { name: sample.title }).first()).toBeVisible();
  // The tab always shows the site's name; the share preview names the project.
  await expect(page).toHaveTitle("julia schäffler");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    new RegExp(sample.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
});

test("old ?project= links redirect", async ({ page }) => {
  await page.goto(`/project?project=${sample.slug}`);
  await expect(page).toHaveURL(new RegExp(`${projectPath(sample.slug)}$`));
});

test("unknown pages fall back to the index", async ({ page }) => {
  // The 404 page itself is expected here; any other failure still counts.
  page.removeAllListeners("response");
  await page.goto("/no-such-page");
  await expect(page).toHaveURL(/\/$/);
});

test("desktop arrows move to the next project", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones use the pager's next button (mobile.spec.ts)");
  await page.goto(projectPath(projects[0].slug));
  const next = page.getByRole("button", { name: /^Next project: / });
  const label = (await next.getAttribute("aria-label"))!.replace("Next project: ", "");
  await next.click();
  await expect(page).not.toHaveURL(new RegExp(`${projectPath(projects[0].slug)}$`));
  await expect(page.getByRole("heading", { name: label }).first()).toBeVisible();
});
