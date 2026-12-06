import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useFallbackSrc } from "../../hooks/useFallbackSrc";
import { useLoopFrom } from "../../hooks/useLoopFrom";
import { useNearViewport } from "../../hooks/useNearViewport";
import { gridImageHeight } from "../../utils/imageSize";
import styles from "./GridImage.module.css";

interface GridImageProps {
  // The grid-sized copy, and the upload to fall back to if it's missing.
  src: string;
  original: string;
  // A video's first frame: shown until it plays, and what the loading screen
  // waits for instead of the video itself.
  poster?: string;
  // Videos hold off until the loading screen has gone, so they don't compete
  // with the images still revealing for bandwidth.
  play: boolean;
  // Width ÷ height from the build, if known. Sizes the box before the file
  // arrives, so a cell doesn't start at the browser's default video shape (or
  // zero height for an image) and jump once the media loads.
  aspect?: number;
  // "Crop focus" (0–100 across): where a cropped image stays anchored (the
  // mobile rows crop each image to its cell's width).
  focus?: number;
  alt: string;
  // Position among the project's grid images; sets its cascading height.
  rank: number;
  // How urgently to fetch it (see GridView): "high" for the first few cells,
  // likely the largest thing on a phone's first screen, "eager" for the rest of
  // the first screen, "lazy" for everything further down.
  priority: GridPriority;
  isVideo: boolean;
  // Video only: seconds where it opens and loops back to (useLoopFrom).
  start?: number;
  onActivate: (event: React.MouseEvent<HTMLElement>) => void;
  // Reports the media's natural aspect ratio once known, so the grid can lay
  // out its justified rows.
  onAspect?: (aspect: number) => void;
}

export type GridPriority = "high" | "eager" | "lazy";

// No layoutId here: opening a project doesn't morph the clicked image. The
// detail strip rises in from the bottom on its own instead. Plain elements,
// not motion ones: the grid's fades run on its container and in CSS.
export function GridImage({ src: preferred, original, poster, play, aspect, focus = 50, alt, rank, priority, isVideo, start = 0, onActivate, onAspect: reportUp }: GridImageProps) {
  // Height goes through a CSS variable so the mobile layout can override it.
  const style = {
    "--img-h": `${gridImageHeight(rank)}px`,
    objectPosition: `${focus}% 50%`,
  } as CSSProperties;

  // Media without a build-time ratio (external videoUrls) keeps the first one
  // it measures, so it too holds its shape once known.
  const [measured, setMeasured] = useState<number>();
  const onAspect = (value: number) => {
    setMeasured((prev) => prev ?? value);
    reportUp?.(value);
  };
  const ratio = aspect ?? measured;
  if (ratio) style.aspectRatio = ratio;

  const mediaRef = useRef<HTMLImageElement & HTMLVideoElement>(null);
  const reportAspect = () => {
    const el = mediaRef.current;
    if (!el) return;
    const [w, h] = isVideo ? [el.videoWidth, el.videoHeight] : [el.naturalWidth, el.naturalHeight];
    if (w && h) onAspect(w / h);
  };

  const { src, isOriginal, fallBack } = useFallbackSrc(preferred, original);
  // A broken asset still needs a ratio, or the mobile layout would wait forever.
  const reportBroken = () => (isOriginal ? onAspect(1) : fallBack());
  useLoopFrom(mediaRef, isVideo ? start : 0, src);

  // The poster has the video's proportions, so the layout needn't wait for
  // the video's own metadata. If it fails, onLoadedMetadata still reports.
  useEffect(() => {
    if (!isVideo || !poster) return;
    const img = new Image();
    img.onload = () => img.naturalHeight && onAspect(img.naturalWidth / img.naturalHeight);
    img.src = poster;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVideo, poster]);

  // A video with a poster stays unloaded until it's near the viewport, and
  // pauses again once scrolled well past, so off-screen clips cost nothing.
  // Without a poster (an external link) there's nothing to show meanwhile,
  // and its first frame (or its ratio, if the build couldn't measure it) is
  // needed up front, so it loads and starts at once as before.
  const gated = isVideo && !!poster;
  const near = useNearViewport(mediaRef, gated);
  const startNow = (play || !poster) && near;
  useEffect(() => {
    const el = mediaRef.current;
    if (!isVideo || !el) return;
    // play() rejects if the browser blocks it; the poster stays up then.
    if (startNow) el.play().catch(() => {});
    else if (gated) el.pause();
  }, [isVideo, gated, startNow, src]);

  // Cached media can finish loading before the load listener is attached.
  useEffect(() => {
    const el = mediaRef.current;
    if (el && (isVideo ? el.readyState >= 1 : el.complete)) reportAspect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, isVideo]);

  if (isVideo) {
    return (
      <video
        ref={mediaRef}
        className={styles.image}
        src={src}
        poster={poster}
        aria-label={alt}
        muted
        loop={!start}
        playsInline
        preload={!poster ? "auto" : near && play ? "metadata" : "none"}
        onClick={onActivate}
        onLoadedMetadata={reportAspect}
        onError={reportBroken}
        style={style}
      />
    );
  }

  return (
    <img
      ref={mediaRef}
      className={styles.image}
      src={src}
      alt={alt}
      // Below the first screen, the browser fetches it as it nears the
      // viewport. Only with a build-time ratio: without one the layout needs
      // the file to measure, so it can't wait.
      loading={priority === "lazy" && aspect ? "lazy" : "eager"}
      // Lowercase: React 18 doesn't know the camelCase prop and warns.
      {...{ fetchpriority: priority === "high" ? "high" : "auto" }}
      decoding="async"
      draggable={false}
      onClick={onActivate}
      onLoad={reportAspect}
      onError={reportBroken}
      style={style}
    />
  );
}
