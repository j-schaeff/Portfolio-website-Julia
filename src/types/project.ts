import type { TextLink } from "../utils/richText";

export type ImageSize = 1 | 2 | 3 | 4 | 5;

export interface ProjectImage {
  // The uploaded original; components fall back to it if a copy is missing.
  src: string;
  // Web-sized copies (see src/utils/media.ts): `thumb` for the index grid,
  // `full` for the detail strip. For a video both are the
  // re-encoded file and `poster` is its first frame. `thumbSmall` and
  // `posterSmall` are the grid's half-height copies for phones.
  thumb: string;
  thumbSmall: string;
  full: string;
  poster?: string;
  posterSmall?: string;
  // Width ÷ height, recorded at build time so the grid can lay out before the
  // media loads. Missing for external links; the grid measures those instead.
  aspect?: number;
  size: ImageSize;
  // Horizontal focal point, 0–100 (0 = left edge, 50 = middle). Only the
  // first image on a phone uses it: cropped to fill the screen, it keeps this
  // part in view (StripImage).
  focus: number;
  hideInGrid: boolean;
  alt: string;
  isVideo: boolean;
  // A video with an audible soundtrack (found at build time); the detail
  // strip shows a sound toggle beneath it.
  hasAudio: boolean;
  // Videos only: seconds into the clip where playback opens and each loop
  // restarts (useLoopFrom). 0 = the beginning, as a plain loop.
  start: number;
}

export interface Frontmatter {
  title: string;
  type: string;
  // Plain text; links from the CMS's Markdown are offsets into it.
  description: string;
  descriptionLinks: TextLink[];
  year: number;
  images: ProjectImage[];
}

export interface Project extends Frontmatter {
  slug: string;
}
