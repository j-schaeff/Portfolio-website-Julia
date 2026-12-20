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

test("unknown pages show the 404 page, which links back to the index", async ({ page }) => {
  // The 404 response itself is expected here; any other failure still counts.
  page.removeAllListeners("response");
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the index" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a link to a project that doesn't exist shows the 404 page", async ({ page }) => {
  page.removeAllListeners("response");
  await page.goto("/project/no-such-project");
  await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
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
