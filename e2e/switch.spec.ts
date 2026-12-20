import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { projectPath, projects } from "./content";

// Desktop project switching: the wheel, the arrows and the switch animation
// (ScrollStrip). Played with motion on, since the switch's out-then-in is
// what these guard.
test.use({ contextOptions: { reducedMotion: "no-preference" } });
test.beforeEach(({ isMobile }) => test.skip(isMobile, "desktop project page only"));

const groups = (page: Page) => page.locator("[data-project-slug]");
const slugOf = (page: Page) => decodeURIComponent(new URL(page.url()).pathname.split("/").pop()!);
const titleOf = (slug: string) => projects.find((p) => p.slug === slug)!.title;

// One wheel gesture: a quick burst, then quiet (as a trackpad sends it).
async function wheelGesture(page: Page, deltaY: number) {
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, deltaY);
    await page.waitForTimeout(16);
  }
}

test("each scroll switches exactly one project, and the title keeps one colour", async ({ page }) => {
  await page.goto(projectPath(projects[0].slug));
  await expect(groups(page)).toHaveCount(1);
  await page.waitForTimeout(1500); // the page's own entrance
  await page.mouse.move(700, 300);

  // Every colour the title takes over several switches. Over the bare page
  // below the strip it should never change; a flash means images the strip
  // hides were counted as behind it (utils/contrast.ts).
  const SWITCHES = 4;
  const colours = page.evaluate(
    (ms) =>
      new Promise<string[]>((resolve) => {
        const seen = new Set<string>();
        const t0 = performance.now();
        const tick = () => {
          const title = document.querySelector("h2")?.parentElement;
          if (title) seen.add(getComputedStyle(title).color);
          if (performance.now() - t0 < ms) requestAnimationFrame(tick);
          else resolve([...seen]);
        };
        tick();
      }),
    SWITCHES * 1600 + 600,
  );

  for (let i = 0; i < SWITCHES; i++) {
    const before = slugOf(page);
    await wheelGesture(page, 40);
    await expect(page).not.toHaveURL(new RegExp(`${projectPath(before)}$`));
    const now = slugOf(page);
    await expect(page.getByRole("heading", { name: titleOf(now) })).toBeVisible();
    // The momentum tail didn't count as a second switch.
    await page.waitForTimeout(1200);
    expect(slugOf(page)).toBe(now);
    // The old project's images have gone; only the new one is left.
    await expect(groups(page)).toHaveCount(1);
    await expect(groups(page)).toHaveAttribute("data-project-slug", now);
  }
  expect(await colours).toHaveLength(1);
});

test("rapid arrow clicks land on the right project with nothing left over", async ({ page }) => {
  await page.goto(projectPath(projects[0].slug));
  await page.waitForTimeout(1500);
  const next = page.getByRole("button", { name: /^Next project: / });
  const expected: string[] = [];
  for (let i = 0; i < 5; i++) {
    expected.push((await next.getAttribute("aria-label"))!.replace("Next project: ", ""));
    await next.click();
  }
  const last = expected[expected.length - 1];
  await expect(page.getByRole("heading", { name: last })).toBeVisible();
  expect(titleOf(slugOf(page))).toBe(last);
  // Every leaving project's images finish and unmount.
  await expect(groups(page)).toHaveCount(1, { timeout: 3000 });
});

test("scrolling over a video still switches project, and its sound button works", async ({ page }) => {
  // A project with a video in its strip.
  let found = false;
  for (const p of projects) {
    await page.goto(projectPath(p.slug));
    if ((await page.locator("[data-project-slug] video").count()) > 0) {
      found = true;
      break;
    }
  }
  test.skip(!found, "no project with a video");
  const start = slugOf(page);
  await page.waitForTimeout(1500);

  const sound = page.getByRole("button", { name: /^(Play|Mute) sound$/ }).first();
  if ((await sound.count()) > 0) {
    const before = await sound.getAttribute("aria-pressed");
    await sound.click();
    await expect(sound).not.toHaveAttribute("aria-pressed", before!);
  }

  const box = (await page.locator("[data-project-slug] video").first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await wheelGesture(page, 40);
  await expect(page).not.toHaveURL(new RegExp(`${projectPath(start)}$`));
});
