import { expect, test } from "./fixtures";
import { projectPath, sample } from "./content";

test.beforeEach(({ isMobile }) => test.skip(!isMobile, "phone layout only"));

test("tapping the title opens the focused view with the description", async ({ page }) => {
  await page.goto(projectPath(sample.slug));
  const title = page.getByRole("button", { name: sample.title, expanded: false });
  await title.click();
  await expect(page.getByRole("button", { name: sample.title, expanded: true })).toBeVisible();
  // A 4-letter word from the description: too short to be hyphenated, so it
  // appears whole in the justified text, which only shows in this view.
  const words = sample.description.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").match(/\b\p{L}{4}\b/gu) ?? [];
  const info = page.locator("section", { has: page.getByRole("button", { expanded: true }) });
  await expect(info.getByText(words[0] ?? "", { exact: false }).first()).toBeVisible();
});

test("the next button moves to the next project", async ({ page }) => {
  await page.goto(projectPath(sample.slug));
  const next = page.getByRole("button", { name: /^View / }).first();
  const title = (await next.getAttribute("aria-label"))!.replace(/^View /, "");
  await next.click();
  await expect(page).not.toHaveURL(new RegExp(`${projectPath(sample.slug)}$`));
  await expect(page.getByRole("button", { name: title, expanded: false })).toBeVisible();
});
