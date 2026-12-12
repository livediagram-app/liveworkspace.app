'use client';

import type { TourSite } from '@liveworkspace/marketing-site/lib/tours';
import { useEffect, useRef, useState, type ReactNode } from 'react';

// An app's tour playing as a muted preview in its section of the front door (liveworkspace/docs/specs/006-media/tours.md
// "On liveworkspace.app's apps"). Nothing of the video loads until the section first comes on screen: then the
// address is worked out (its code too, the tour list and the sites list, so the page's first load pays for neither)
// and the muted copy plays from the tour's first chapter, pausing whenever the section leaves the screen. With reduced
// motion it never loads: the poster under it stays. The visitor can pause it (a moving picture over five seconds
// long), and a preview they paused stays paused. While the tour's player is open (its button, `children`, laid over
// the preview) the preview waits, and carries on when the player hands focus back to the button.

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
  // The player is open over it.
  const [held, setHeld] = useState(false);
  const [showing, setShowing] = useState(false);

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

  const playing = Boolean(src) && onScreen && !still && !paused && !held;
  useEffect(() => {
    const v = video.current;
    if (!v || !src) return;
    if (playing) void v.play().catch(() => undefined);
    else v.pause();
  }, [playing, src]);

  return (
    <div
      ref={box}
      className="relative aspect-video"
      onClickCapture={(e) => {
        // The tour's button pressed (not a press inside the player, drawn elsewhere on the page): wait for it.
        const target = e.target as Element;
        if (e.currentTarget.contains(target) && target.closest('button[data-tour]')) setHeld(true);
      }}
      onFocus={(e) => {
        // The player hands focus back to its button as it closes: carry on.
        if (held && (e.target as Element).matches('button[data-tour]')) setHeld(false);
      }}
    >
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
        {/* In the page from the start, given its file (and its poster, which a browser would fetch at once) only
            when it first comes on screen. */}
        <video
          ref={video}
          src={src ? `${src}#t=${startAt}` : undefined}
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
