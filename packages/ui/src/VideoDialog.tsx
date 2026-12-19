'use client';

// A video in a dialog centred over the page (owner, 2026-11-17: modals open in the middle), under the illustrated hero
// header: the art, the title and a line under it, the page's own actions (a walkthrough's Share) beside Full Screen,
// then Help and Close in one pill. Then the video with the browser's own controls. A walkthrough plays in it from
// the editor's Tools and from the Explorer's library alike, and an app's tour from its landing hero (liveworkspace/docs/specs/006-media/tours.md
// "The player"), which adds its poster, its own events, a layer over the video (loading, an error) and its chapters
// under it.
//
// The video gets its file, and is told to start, only once it is on the page (its ref), never as it is drawn:
// React can draw the player and then drop that drawing (the page changed while it was first being drawn) before it
// reaches the page, and a dropped <video> already given its file and `autoplay` loads and plays on, off the page, where
// nothing can pause it (Work Tracker 1686: the tour's sound played on after its pause until a refresh). Closing lets the
// file go, so nothing of it keeps loading or playing.

import {
  useId,
  useCallback,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type Ref,
  type VideoHTMLAttributes,
} from 'react';
import { Dialog } from './dialog/Dialog';
import { HeroDialogHeader } from './dialog/hero/HeroDialogHeader';
import type { HeroArt } from './dialog/hero/hero-art';
import { MaximizeIcon } from './icons/navigation';
import { Tooltip } from './Tooltip';

const ICON_BUTTON =
  'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-black/5 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-slate-100';

export function VideoDialog({
  art,
  title,
  meta,
  src,
  actions,
  help,
  onClose,
  poster,
  videoRef,
  videoProps,
  over,
  below,
}: {
  art: HeroArt;
  title: string;
  meta?: ReactNode;
  src: string;
  actions?: ReactNode;
  /** Its Help, the app's help link in its `header` look (or a HeaderHelpLink), in the pill with the close. */
  help?: ReactNode;
  onClose: () => void;
  /** Shown until the first frame. */
  poster?: string;
  /** The video element, for a caller that seeks or plays it. */
  videoRef?: Ref<HTMLVideoElement | null>;
  /** The video's own events (`onError`, `onTimeUpdate` and the like). */
  videoProps?: Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster' | 'ref' | 'autoPlay'>;
  /** Drawn over the video, in its box: a spinner while it loads, a message when it cannot play. */
  over?: ReactNode;
  /** Under the video, inside the dialog: a tour's chapters. */
  below?: ReactNode;
}) {
  const titleId = useId();
  const video = useRef<HTMLVideoElement & { webkitEnterFullscreen?: () => void }>(null);
  useImperativeHandle<HTMLVideoElement | null, HTMLVideoElement | null>(
    videoRef,
    () => video.current,
    [],
  );
  // Called as the video reaches the page (a dialog drawn in Tools may get there a render after this one) and again
  // for a new file; what it returns runs as the video leaves the page, or before the next file.
  const onPage = useCallback(
    (v: HTMLVideoElement | null) => {
      video.current = v;
      if (!v) return;
      v.autoplay = true;
      v.src = src;
      return () => {
        releaseVideo(v);
        if (video.current === v) video.current = null;
      };
    },
    [src],
  );
  const fullScreen = () => {
    const v = video.current;
    if (!v) return;
    if (v.requestFullscreen) void v.requestFullscreen().catch(() => undefined);
    // iPhone Safari: only the video's own full screen.
    else v.webkitEnterFullscreen?.();
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="3xl" initialFocus="container">
      <div data-video-dialog="" className="flex min-h-0 flex-1 flex-col">
        <HeroDialogHeader
          art={art}
          titleId={titleId}
          // The whole name on hover when the heading cuts it short.
          title={
            <Tooltip label={title}>
              <span>{title}</span>
            </Tooltip>
          }
          subtitle={meta}
          help={help}
          onClose={onClose}
          actions={
            <>
              {actions}
              {/* No tooltip: the icon says it (owner, 2026-11-17); its name is for screen readers. */}
              <button
                type="button"
                aria-label="Full Screen"
                onClick={fullScreen}
                className={ICON_BUTTON}
              >
                <MaximizeIcon size={14} />
              </button>
            </>
          }
        />
        {/* A column, so on a short screen (a phone, under a tour's chapters) the video itself shrinks with its box,
            letterboxed, instead of spilling over what is under it. */}
        <div className="relative flex min-h-0 flex-col overflow-hidden">
          <video
            ref={onPage}
            poster={poster}
            controls
            playsInline
            {...videoProps}
            className={`block max-h-[calc(100dvh-12rem)] min-h-0 w-full flex-1 bg-black object-contain ${below ? '' : 'sm:rounded-b-2xl'}`}
          />
          {over}
        </div>
        {below}
      </div>
    </Dialog>
  );
}

/** Stops a video and lets its file go: no more of it loads, and nothing of it plays on once it leaves the page. */
function releaseVideo(v: HTMLVideoElement) {
  v.pause();
  v.autoplay = false;
  v.removeAttribute('src');
  // Reloading with no source drops what was buffered and ends the download.
  v.load();
}
