// The logo loading screen + row reveal play once per page load: on first
// entry or a refresh, never when navigating back to the index inside the app.
// Module state survives client-side navigation and resets on reload.
//
// Reading and marking are separate on purpose: StrictMode runs useState
// initializers twice in dev, so a read-and-set "claim" would see the intro as
// already played on its second call. Read in the initializer, mark in an effect.
let played = false;

export const introPending = () => !played;

export const markIntroPlayed = () => {
  played = true;
};

// Desktop detail view: the "Scroll" hint beside the project counter shows
// until the visitor first switches project, then stays hidden for the rest of
// the page load (ProjectHint). Same module-state pattern as above.
let scrollHintSeen = false;

export const scrollHintPending = () => !scrollHintSeen;

export const markScrollHintSeen = () => {
  scrollHintSeen = true;
};

// List view: the row cascade plays on the first visit to the list per page
// load; later visits only fade the page in (ListView). Same pattern as above.
let listIntroPlayed = false;

export const listIntroPending = () => !listIntroPlayed;

export const markListIntroPlayed = () => {
  listIntroPlayed = true;
};

// Mobile index: the pull-to-About teaser plays once per page load, and not at
// all once the visitor has pulled or opened About themselves (usePullToAbout).
// Same pattern as above.
let aboutTeaseSeen = false;

export const aboutTeasePending = () => !aboutTeaseSeen;

export const markAboutTeaseSeen = () => {
  aboutTeaseSeen = true;
};
