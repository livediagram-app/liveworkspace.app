'use client';

// A host's picture fading in over its skeleton (one-explorer.md "Previews fade in, never pop", Work Tracker 1974).
// Every Explorer surface draws an item's picture through the host's `renderThumbnail`, and each host draws it through
// this: the skeleton while the picture is on its way, then, once the browser has loaded and decoded the picture (so it
// is never half drawn), the picture fades in over the skeleton while the skeleton fades out beneath it, in the same
// box, on opacity alone (explorer.css `.lw-preview-*`).
//
// Hundreds of cards can hold one, so it costs nothing per card: the picture's own load event sets a data attribute on
// the <img> and CSS does the rest, with no timer, no state and no render. A faded-out skeleton is hidden and its
// animation paused. A picture already in the page's cache when the box mounted (`instant`, or one the browser already
// holds decoded) shows at once with no skeleton and no fade, so scrolling back is never slowed. Under reduced motion
// the picture replaces the skeleton at once.
//
// Both are drawn absolutely, filling the host's box, which must be `relative` (or otherwise positioned).

import type { ReactNode } from 'react';

/** Set on the <img> once it has decoded: the cross-fade's trigger. */
export const PREVIEW_SHOWN = 'data-preview-shown';
/** Set on an <img> shown at once, with no fade. */
export const PREVIEW_INSTANT = 'data-preview-instant';

function show(img: HTMLImageElement) {
  img.setAttribute(PREVIEW_SHOWN, '');
}

// Mounted already drawn (the browser held it decoded, as a blob URL a remount reuses is): shown at once, no fade.
function showIfDrawn(img: HTMLImageElement | null) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  img.setAttribute(PREVIEW_INSTANT, '');
  show(img);
}

// Loaded: shown once decoded, so the fade never starts on a half-drawn picture. A browser that cannot say (no
// decode()), or a decode that fails after a load that succeeded, shows it as it is.
function revealDecoded(e: { currentTarget: HTMLImageElement }) {
  const img = e.currentTarget;
  if (img.hasAttribute(PREVIEW_SHOWN)) return;
  if (typeof img.decode !== 'function') {
    show(img);
    return;
  }
  img.decode().then(
    () => show(img),
    () => show(img),
  );
}

/** The skeleton a box shows while its picture is on its way: a soft wash, pulsing gently (still under reduced
 *  motion). */
export function PreviewSkeleton() {
  return (
    <span
      data-preview-pulse=""
      className="block size-full bg-slate-100 motion-safe:animate-pulse dark:bg-slate-700/50"
    />
  );
}

export function PreviewFade({
  src,
  instant = false,
  skeleton,
  onBroken,
  backgroundColor,
  className = '',
}: {
  // The picture's address, or null while it is on its way (the skeleton alone).
  src: string | null;
  // The page already held this picture when the box mounted: shown at once, with no skeleton and no fade.
  instant?: boolean;
  // Drawn beneath while the picture is on its way; PreviewSkeleton when not given.
  skeleton?: ReactNode;
  // The browser could not draw the picture: the host shows its no-picture state in its place.
  onBroken?: () => void;
  // The picture's own background (an editor's canvas colour), so an object-contain letterbox fades in with it.
  backgroundColor?: string | null;
  // The picture's fit (object-cover, object-contain, object-top).
  className?: string;
}) {
  return (
    <>
      {src ? (
        // A blob URL, not a remote asset, so a plain <img>. Keyed by its address, so a new picture (a new version,
        // the other appearance) starts unshown and fades in again, never showing before it has decoded.
        <img
          key={src}
          ref={instant ? undefined : showIfDrawn}
          src={src}
          alt=""
          draggable={false}
          data-preview-img=""
          {...(instant ? { [PREVIEW_SHOWN]: '', [PREVIEW_INSTANT]: '' } : {})}
          onLoad={instant ? undefined : revealDecoded}
          onError={onBroken}
          style={backgroundColor ? { backgroundColor } : undefined}
          className={`lw-preview-img ${className}`}
        />
      ) : null}
      {src && instant ? null : (
        <span aria-hidden data-preview-skeleton="" className="lw-preview-skeleton">
          {skeleton ?? <PreviewSkeleton />}
        </span>
      )}
    </>
  );
}
