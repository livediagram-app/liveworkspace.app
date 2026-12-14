'use client';

// A walkthrough's preview in the Walkthroughs list (each canvas app's docs/specs/012-collaboration/walkthroughs.md
// "In Tools"; liveworkspace/docs/specs/006-media/walkthroughs.md "Poster frames"): its poster frame at 16:9 with its
// length over it, read only once it comes into view and drawn at full size with a skeleton until it arrives, so nothing
// moves. One without a poster (recorded before posters, a replay, or one whose poster failed) shows the Explorer's
// cover: the brand gradient with the recorder's initials. Hovering its row dims it under a play disc; the one being
// fetched to play shows a spinner.

import type { WalkthroughSummary } from '@liveworkspace/media/walkthrough';
import { Chip, GlyphDisc, Spinner } from '@liveworkspace/ui';
import { accountAvatarFill, accountInitials } from '@liveworkspace/workbench/lib/account-avatar';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatClock } from '../timeline';
import { PlayIcon } from './icons';

// How far outside the list's view a poster starts loading, so it is usually there by the time it scrolls in.
const POSTER_MARGIN = '200px';

/** The recorder's initials on a disc in the colour their name picks, as every avatar in the products draws it. */
export function AuthorAvatar({
  name,
  size,
  className = '',
}: {
  name: string | null;
  size: number;
  className?: string;
}) {
  const names = { firstName: null, username: null, fullName: name ?? '' };
  return (
    <GlyphDisc
      aria-hidden
      size={size}
      className={`font-semibold text-white ${className}`}
      style={{ fontSize: Math.round(size * 0.42), backgroundColor: accountAvatarFill(names) }}
    >
      {accountInitials(names)}
    </GlyphDisc>
  );
}

export function WalkthroughPoster({
  walkthrough: w,
  load,
  featured = false,
  loading = false,
  children,
}: {
  walkthrough: WalkthroughSummary;
  // Its poster as an object URL, or null for none (the menu's `poster`).
  load: (id: string) => Promise<string | null>;
  // The list's newest, drawn large: the play disc always on it.
  featured?: boolean;
  // Being fetched to play.
  loading?: boolean;
  // What else sits over it (the newest's marks).
  children?: ReactNode;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [painted, setPainted] = useState(false);
  const wants = w.poster === true && !failed;
  useEffect(() => {
    if (!w.poster) return;
    const el = box.current;
    let live = true;
    const read = () =>
      void load(w.id).then((next) => {
        if (!live) return;
        if (next) setUrl(next);
        else setFailed(true);
      });
    if (!el || typeof IntersectionObserver === 'undefined') {
      read();
      return () => {
        live = false;
      };
    }
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        read();
      },
      { rootMargin: POSTER_MARGIN },
    );
    seen.observe(el);
    return () => {
      live = false;
      seen.disconnect();
    };
  }, [w.id, w.poster, load]);

  const disc = featured ? 56 : 24;
  return (
    <span
      ref={box}
      data-walkthrough-poster={wants ? (painted ? 'shown' : 'loading') : 'cover'}
      className={`relative block aspect-video shrink-0 overflow-hidden ${
        featured ? 'w-full rounded-xl' : 'w-[88px] rounded-[7px]'
      } ${
        wants
          ? `bg-slate-100 dark:bg-slate-800 ${painted ? '' : 'motion-safe:animate-pulse'}`
          : 'bg-gradient-to-br from-brand-500 via-brand-600 to-violet-700'
      } shadow-[inset_0_0_0_1px_rgb(15_23_42/0.08)]`}
    >
      {wants ? (
        url ? (
          <img
            src={url}
            alt=""
            draggable={false}
            onLoad={() => setPainted(true)}
            onError={() => setFailed(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-short motion-reduce:transition-none ${
              painted ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : null
      ) : (
        <Cover walkthrough={w} featured={featured} />
      )}
      {children}
      {/* Hover, focus and opening: the preview dims under the play disc (always shown on the newest). */}
      <span
        aria-hidden
        className={`absolute inset-0 transition-opacity duration-short motion-reduce:transition-none ${
          loading
            ? 'bg-slate-900/45 opacity-100'
            : 'bg-slate-900/25 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-[[data-play]:focus-visible]:opacity-100'
        }`}
      />
      <span
        aria-hidden
        className={`absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center transition-opacity duration-short motion-reduce:transition-none ${
          loading || featured
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-has-[[data-play]:focus-visible]:opacity-100'
        }`}
        style={{ width: disc, height: disc }}
      >
        {loading ? (
          <span className="text-white">
            <Spinner size={featured ? 24 : 14} />
          </span>
        ) : (
          <span
            className={`flex h-full w-full items-center justify-center rounded-full text-brand-700 shadow-[0_6px_18px_rgb(7_89_133/0.3)] transition-colors duration-short motion-reduce:transition-none ${
              featured ? 'bg-white/95 group-hover:bg-white' : 'bg-white'
            }`}
          >
            <PlayIcon size={featured ? 22 : 10} className="translate-x-px" />
          </span>
        )}
      </span>
      <Chip
        radius="sm"
        className={`absolute bg-slate-950/70 font-semibold tabular-nums text-white ${
          featured
            ? 'bottom-2.5 right-2.5 px-[7px] py-0.5 text-[11px]'
            : 'bottom-[5px] right-[5px] px-[5px] text-[10px]'
        }`}
      >
        {formatClock(w.durationMs)}
      </Chip>
    </span>
  );
}

// The Explorer's cover (packages/explorer WalkthroughCard): the brand gradient under a faint dot grid, and on a row the
// recorder's initials at its centre (the newest names them in its pill instead).
function Cover({
  walkthrough: w,
  featured,
}: {
  walkthrough: WalkthroughSummary;
  featured: boolean;
}) {
  const dots = useId();
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-white/20">
        <defs>
          <pattern
            id={dots}
            width={featured ? 16 : 12}
            height={featured ? 16 : 12}
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${dots})`} />
      </svg>
      {featured ? null : (
        <GlyphDisc
          aria-hidden
          size={22}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/20 text-[9px] font-semibold text-white ring-1 ring-white/35"
        >
          {accountInitials({ firstName: null, username: null, fullName: w.author ?? '' })}
        </GlyphDisc>
      )}
    </>
  );
}
