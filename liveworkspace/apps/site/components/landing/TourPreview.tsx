'use client';

import { useTourPlayerOpen } from '@liveworkspace/marketing-site/lib/tour-player';
import type { TourSite } from '@liveworkspace/marketing-site/lib/tours';
import { useEffect, useRef, useState, type ReactNode } from 'react';

// An app's tour playing as a muted preview in its section of the front door (liveworkspace/docs/specs/006-media/tours.md
// "On liveworkspace.app's apps"). Nothing of the video loads until the section first comes on screen: then the
// address is worked out (its code too, the tour list and the sites list, so the page's first load pays for neither)
// and the muted copy plays from the tour's first chapter. With reduced motion it never loads: the poster under it
// stays. The visitor can pause it (a moving picture over five seconds long), and a preview they paused stays paused.
// Off screen, and while any tour's player is open (its own button, `children`, laid over the preview, or another),
// it lets its file go, and carries on from where it stopped when it is back: a paused video still holding its file
// keeps its share of the page's one connection to liveworkspace.app, and a few of them left the player's own video
// waiting for good (Work Tracker 1761).

/** How much of the preview must be on screen for it to play. */
const ON_SCREEN = 0.35;

const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-3.5">
    <path d="M2.5 1.4v9.2l7.6-4.6-7.6-4.6Z" fill="currentColor" />
  </svg>
);

const PAUSE = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-3.5">
    <path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" fill="currentColor" />
  </svg>
);

export function TourPreview({
  site,
  poster,
  startAt,
  name,
  describedBy,
  children,
}: {
  site: TourSite;
  /** The app's poster on this site, shown until the video's first frame and in its place with reduced motion. */
  poster: string;
  /** Where the preview starts: the tour's first chapter, past its opening words. */
  startAt: number;
  /** The video's name ("livediagram tour preview"). */
  name: string;
  /** The id of the line on what the tour shows (the figure's caption). */
  describedBy: string;
  /** The tour's button, laid over the whole preview. */
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string>();
  const [onScreen, setOnScreen] = useState(false);
  const [still, setStill] = useState(true);
  // The visitor's own pause, which nothing but their own press undoes.
  const [paused, setPaused] = useState(false);
  const playerOpen = useTourPlayerOpen();
  const [showing, setShowing] = useState(false);
  // Where it carries on from when it is given its file again.
  const resumeAt = useRef(startAt);

  // Reduced motion keeps the poster, and turning it on stops a preview already playing. So does Save-Data: the preview
  // streams about 1.5 Mbit/s while on screen, which a visitor saving data never asked for.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = Boolean(
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    );
    const read = () => setStill(saveData || query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || still) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(Boolean(entry?.isIntersecting)),
      { threshold: ON_SCREEN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [still]);

  // The address, the first time it is wanted, as the player builds its own: staging's copy from a staging site.
  useEffect(() => {
    if (!onScreen || still || src) return;
    let live = true;
    void import('@liveworkspace/marketing-site/lib/tour-url').then(({ tourPreviewUrl }) => {
      if (live) setSrc(tourPreviewUrl(site, window.location.host));
    });
    return () => {
      live = false;
    };
  }, [onScreen, still, src, site]);

  // Holding its file: on screen, with motion, and no player open. Its file is set here, never as a prop, so letting it
  // go can end its request (removing the file and loading nothing), which a paused video never does.
  const live = Boolean(src) && onScreen && !still && !playerOpen;
  useEffect(() => {
    const v = video.current;
    if (!v || !src || !live) return;
    v.src = `${src}#t=${resumeAt.current}`;
    return () => {
      if (v.currentTime > 0) resumeAt.current = Math.round(v.currentTime * 10) / 10;
      v.pause();
      v.removeAttribute('src');
      v.load();
      setShowing(false);
    };
  }, [live, src]);

  useEffect(() => {
    const v = video.current;
    if (!v || !live) return;
    if (paused) v.pause();
    else void v.play().catch(() => undefined);
  }, [live, paused]);

  return (
    <div ref={box} className="relative aspect-video">
      <div className="absolute inset-0 overflow-hidden rounded-2xl bg-slate-200 shadow-[0_1px_2px_rgb(15_23_42/0.06),0_24px_48px_-16px_rgb(15_23_42/0.25)] dark:bg-slate-900 dark:shadow-2xl">
        <img
          src={poster}
          alt=""
          width={960}
          height={540}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* In the page from the start, given its poster (which a browser would fetch at once) only when it first
            comes on screen, and its file (above) only while it is live. */}
        <video
          ref={video}
          poster={src ? poster : undefined}
          muted
          playsInline
          loop
          preload="none"
          aria-label={name}
          aria-describedby={describedBy}
          onPlaying={() => setShowing(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-long ease-out motion-reduce:transition-none ${showing ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
      {children}
      {still ? null : (
        <button
          type="button"
          aria-label={paused ? 'Play the preview' : 'Pause the preview'}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
          className="touch-target absolute top-3 right-3 flex size-8 cursor-pointer sm:size-9 items-center justify-center rounded-full bg-slate-950/70 text-white ring-1 ring-white/20 transition-colors duration-micro ease-out hover:bg-slate-950/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none sm:top-4 sm:right-4"
        >
          <span className="text-optical-centre">{paused ? PLAY : PAUSE}</span>
        </button>
      )}
    </div>
  );
}
