'use client';

import { VideoDialog } from '@liveworkspace/ui';
import { tourHeroArt } from '@liveworkspace/ui/dialog-hero-art/tour';
import { useEffect, useRef, useState } from 'react';
import type { TranscriptFile } from '../../lib/tour-cues';
import { tourVideoUrl } from '../../lib/tour-url';
import { useTourTelemetry } from './tour-telemetry';
import { chapterAt, TOURS, tourLength, type TourSite } from '../../lib/tours';

// The tour player (liveworkspace/docs/specs/006-media/tours.md "The player"): the shared video dialog under the Tour
// art, the chapters under the video, a spinner while it loads and a way back when it cannot play. Where it stopped is
// kept for the visit only, so opening it again carries on. Its captions (English, off until the viewer turns them on
// in the video's own controls) are the tour's transcript as WebVTT, read from the composition that rendered it.
const resumeAt = new Map<TourSite, number>();

// How long the first frame may take before the spinner shows, so a quick start never flashes one.
const SPINNER_AFTER_MS = 400;
// How often a loading tour's video is looked at for a failure no event reported.
const LOAD_CHECK_MS = 500;

export default function TourDialog({
  site,
  startAt,
  poster = '/tour-poster.webp',
  onClose,
}: {
  site: TourSite;
  startAt?: number;
  /** The poster until the first frame: the site's own, or the app's copy on liveworkspace.app's apps section. */
  poster?: string;
  onClose: () => void;
}) {
  const tour = TOURS[site];
  const video = useRef<HTMLVideoElement | null>(null);
  const telemetry = useTourTelemetry();
  // What this opening has reported, so each counts once: it started, it reached the end, it could not play.
  const reported = useRef({ played: false, ended: false, refused: false });
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const [src] = useState(() => tourVideoUrl(site, window.location.host));
  const captions = useCaptions(site);

  useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => setSlow(true), SPINNER_AFTER_MS);
    // A source that cannot play (an error page where the video should be) can leave the video with an error and no
    // `error` event, in Chrome: so while it loads, look at the video's own state too, until it plays or fails.
    const check = window.setInterval(() => {
      const v = video.current;
      if (v && (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)) {
        setFailed(true);
        setLoading(false);
      }
    }, LOAD_CHECK_MS);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(check);
    };
  }, [loading]);

  function fail() {
    setFailed(true);
    setLoading(false);
  }

  // A tour that could not play, reported once for this opening however it failed (an event, or the check above).
  useEffect(() => {
    if (!failed || reported.current.refused) return;
    reported.current.refused = true;
    telemetry.refused();
  }, [failed, telemetry]);

  const close = () => {
    // Shut before the end, after it had started: the drop-off the dashboard reads beside Ended.
    if (reported.current.played && !reported.current.ended) telemetry.closed();
    const v = video.current;
    if (v) {
      resumeAt.set(site, v.currentTime);
      v.pause();
    }
    onClose();
  };

  const jump = (at: number) => {
    const v = video.current;
    if (!v) return;
    telemetry.chapter();
    v.currentTime = at;
    void v.play().catch(() => undefined);
  };

  const retry = () => {
    const v = video.current;
    setFailed(false);
    setLoading(true);
    setSlow(false);
    if (!v) return;
    v.load();
    void v.play().catch(() => undefined);
  };

  return (
    <VideoDialog
      art={tourHeroArt}
      title={`${site} tour`}
      meta={`${tourLength(tour.seconds)} · Sound on`}
      src={src}
      poster={poster}
      onClose={close}
      videoRef={video}
      videoProps={{
        preload: 'metadata',
        children: captions ? (
          <track kind="captions" src={captions} srcLang="en" label="English" />
        ) : null,
        onLoadedMetadata: (e) => {
          const at = startAt ?? resumeAt.get(site);
          if (at) e.currentTarget.currentTime = at;
        },
        onLoadedData: () => {
          setLoading(false);
          setSlow(false);
        },
        onError: fail,
        onPlaying: () => {
          if (reported.current.played) return;
          reported.current.played = true;
          telemetry.played();
        },
        onEnded: () => {
          if (reported.current.ended) return;
          reported.current.ended = true;
          telemetry.ended();
        },
        onTimeUpdate: (e) => setPlaying(chapterAt(tour.chapters, e.currentTarget.currentTime)),
      }}
      over={
        failed ? (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/85 p-6 text-center text-white"
          >
            <p className="text-lg font-semibold">This tour won&rsquo;t play right now</p>
            <p className="max-w-sm text-sm text-slate-300">Check your connection and try again.</p>
            <button
              type="button"
              onClick={retry}
              className="mt-1 cursor-pointer rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Try Again
            </button>
          </div>
        ) : loading && slow ? (
          <div
            role="status"
            aria-label="Loading the tour"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="size-11 rounded-full border-4 border-white/25 border-t-white motion-safe:animate-spin" />
          </div>
        ) : null
      }
      below={
        <nav
          aria-label="Chapters"
          className="flex shrink-0 flex-wrap gap-1 border-t border-slate-200 px-3 py-2.5 sm:rounded-b-2xl dark:border-slate-800"
        >
          {tour.chapters.map((c, i) => (
            <button
              key={c.name}
              type="button"
              aria-current={i === playing ? 'true' : undefined}
              onClick={() => jump(c.at)}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2.5 sm:min-h-9 text-sm font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-slate-200 dark:hover:bg-slate-800 ${i === playing ? 'bg-brand-50 shadow-[inset_0_-2px_0_var(--color-brand-500)] dark:bg-brand-500/15' : ''}`}
            >
              <span className="text-slate-500 tabular-nums dark:text-slate-400">
                {tourLength(c.at)}
              </span>
              {c.name}
            </button>
          ))}
        </nav>
      }
    />
  );
}

/** This tour's transcript's own chunk, loaded with the player: only the one tour's words. */
const TRANSCRIPTS: Record<TourSite, () => Promise<{ default: unknown }>> = {
  livediagram: () => import('../../lib/tour-transcripts/livediagram-intro-6.json'),
  liveplanner: () => import('../../lib/tour-transcripts/liveplanner-intro-2.json'),
  livedocuments: () => import('../../lib/tour-transcripts/livedocuments-intro-3.json'),
  livedesign: () => import('../../lib/tour-transcripts/livedesign-intro-2.json'),
  livehuddle: () => import('../../lib/tour-transcripts/livehuddle-intro-3.json'),
  liveknowledge: () => import('../../lib/tour-transcripts/liveknowledge-intro-2.json'),
  liveworkspace: () => import('../../lib/tour-transcripts/liveworkspace-intro-2.json'),
};

/** The tour's captions as a WebVTT file's address (an object URL, let go as the player closes); null until made. */
function useCaptions(site: TourSite): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    void Promise.all([TRANSCRIPTS[site](), import('../../lib/tour-vtt')])
      .then(([transcript, { toWebVtt }]) => {
        if (!live) return;
        made = URL.createObjectURL(
          new Blob([toWebVtt(transcript.default as TranscriptFile)], { type: 'text/vtt' }),
        );
        setUrl(made);
      })
      .catch(() => undefined);
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [site]);
  return url;
}
