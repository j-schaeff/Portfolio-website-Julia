export const EASE = [0.22, 1, 0.36, 1] as const;

// Shared timing for the grid's fade and the metadata fade-in.
export const ZOOM_TRANSITION = { duration: 0.6, ease: EASE } as const;

// Grid→detail entrance: the index fades out while the project's strip images
// rise up from below, one after another, left to right.
export const RISE_TRANSITION = { duration: 0.9, ease: EASE } as const;
export const RISE_STAGGER = 0.06;
// Desktop project switch (scrolling, ScrollStrip): out, then in. The old
// project's images fade and lift away SWITCH_LIFT px in the scroll direction
// (up when moving on), one after another, left to right; once that wave has
// passed, the new ones play the page's own entrance, the rise
// (RISE_TRANSITION, RISE_STAGGER), from the opposite side. Each new image
// starts after the old one in its place has gone, so the two never overlap.
// Images only: the metadata just swaps to the new project's text.
export const SWITCH_LIFT = 48;
export const SWITCH_EXIT_TRANSITION = { duration: 0.3, ease: [0.4, 0, 1, 1] } as const;
export const SWITCH_EXIT_STAGGER = 0.04;
export const SWITCH_ENTER_DELAY = 0.3;
// The AnimatePresence `custom` of a switch: which way it goes. Read by the
// leaving images' exit at the moment they leave, so it's always the current
// switch's.
export interface SwitchCustom {
  direction: 1 | -1;
}

// Exit fade for the index: short, so it clears before the images settle.
export const GRID_EXIT_TRANSITION = { duration: 0.35, ease: EASE } as const;

// The index's logo opens About as a side sheet: it slides out from the left
// edge, left to right, over the index, which stays put underneath, and the
// Index button slides it back to the left. The navigation state marks both directions, so the
// grid knows to hold still (AnimatedRoutes passes it to the exiting page).
// An "easy ease" (After Effects' default, 33% influence each side): a slow,
// symmetric ease in and out, so the whole page sliding neither jolts off the
// mark nor snaps into place.
export const EASY_EASE = [0.33, 0, 0.67, 1] as const;
// The sheet itself takes a stronger easy ease (66% influence each side): it
// leaves the edge and settles into place more softly than EASY_EASE.
export const SHEET_EASE = [0.66, 0, 0.34, 1] as const;
export const SHEET_TRANSITION = { duration: 1.4, ease: SHEET_EASE } as const;
export const ABOUT_SHEET_STATE = { enter: "sheet" } as const;
// The Contact link (ContactLink) opens About the same way from the project and
// list pages, adding `from`: the page About was opened over. As a sheet, that
// page stays mounted underneath (AnimatedRoutes) instead of the index, and
// About's back button returns to it. Without one (the index's own links) it's
// the index.
export interface AboutState {
  enter?: string;
  from?: string;
}
export function aboutOrigin(state: unknown): string {
  const from = (state as AboutState | null)?.from;
  return typeof from === "string" && from.startsWith("/") && from !== "/about" ? from : "/";
}
// While the sheet slides, its columns ease in one after the other, name
// column first, then the Impressum: each fades in while sliding the last
// SHEET_COLUMN_SHIFT px from the left, with the same easy ease.
export const SHEET_COLUMN_TRANSITION = { duration: 0.9, ease: EASY_EASE } as const;
export const SHEET_COLUMN_DELAY = 0.5;
export const SHEET_COLUMN_STAGGER = 0.35;
export const SHEET_COLUMN_SHIFT = 48;

// Phones open About differently (usePullToAbout): the index's logo glides from
// the bottom of the screen up into About's heading. The rest of About fades in
// behind it (AboutView.module.css, delayed to match).
export const LIFT_TRANSITION = { duration: 0.9, ease: EASE } as const;

// Mobile detail view: once the rise is done, the strip slides a little to the
// left and back, hinting that it scrolls sideways. Out with the usual ease,
// back with a gentler in-out.
export const NUDGE_DELAY = RISE_TRANSITION.duration + RISE_STAGGER;
// How much of the strip past the first image's right edge the nudge shows
// (the gap, then the start of the description card).
export const NUDGE_PEEK = 64;
export const NUDGE_TRANSITION = {
  duration: 1.1,
  times: [0, 0.4, 1],
  ease: [[...EASE], [0.45, 0, 0.55, 1]] as [number, number, number, number][],
};

// Mobile index: once the bottom of the logo scrolls into view, the page plays
// a short pull to About by itself: the logo lifts TEASE_LIFT px and "About ↑"
// fades in under it, holds, then both settle back (usePullToAbout). Once per
// page load.
// About 27px of space between the logo and the hint at the top of the lift.
export const TEASE_LIFT = 40;
export const TEASE_RISE = { duration: 0.5, ease: EASE } as const;
export const TEASE_HOLD = 1;
export const TEASE_SETTLE = { duration: 0.6, ease: [0.45, 0, 0.55, 1] } as const;

// List view entrance, bottom to top after a short beat so it starts as the
// page fade settles: each title fades in and rises a little, then its year and
// type slide out from beside the title to the row's edges, where they rest.
// The stagger stops growing after LIST_ROW_STAGGER_CAP rows, so a long list
// doesn't keep the lines far below the fold waiting.
export const LIST_ROW_RISE = 8;
export const LIST_ROW_TRANSITION = { duration: 0.8, ease: EASE } as const;
export const LIST_EDGE_TRANSITION = { duration: 2.2, ease: EASE } as const;
// How far after its title the year and type start moving.
export const LIST_EDGE_DELAY = 0.15;
export const LIST_ROW_DELAY = 0.1;
export const LIST_ROW_STAGGER = 0.15;
export const LIST_ROW_STAGGER_CAP = 20;
