'use client';

// A video in a dialog centred over the page (owner, 2026-11-17: modals open in the middle), under the illustrated hero
// header: the art, the title and a line under it, the page's own actions (a walkthrough's Share) beside Full Screen,
// and Close. Then the video with the browser's own controls. A walkthrough plays in it from the editor's Tools and from
// the Explorer's library alike, and an app's tour from its landing hero (liveworkspace/docs/specs/006-media/tours.md
// "The player"), which adds its poster, its own events, a layer over the video (loading, an error) and its chapters
// under it.

import {
  useId,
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
  onClose: () => void;
  /** Shown until the first frame. */
  poster?: string;
  /** The video element, for a caller that seeks or plays it. */
  videoRef?: Ref<HTMLVideoElement | null>;
  /** The video's own events (`onError`, `onTimeUpdate` and the like). */
  videoProps?: Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src' | 'poster' | 'ref'>;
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
        <div className="relative min-h-0">
          <video
            ref={video}
            src={src}
            poster={poster}
            controls
            autoPlay
            playsInline
            {...videoProps}
            className={`block max-h-[calc(100dvh-12rem)] min-h-0 w-full bg-black ${below ? '' : 'sm:rounded-b-2xl'}`}
          />
          {over}
        </div>
        {below}
      </div>
    </Dialog>
  );
}
