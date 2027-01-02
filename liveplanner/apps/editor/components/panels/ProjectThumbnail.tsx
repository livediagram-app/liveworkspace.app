'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LocalPreview } from '@liveworkspace/explorer/local-preview';
import { PreviewFade } from '@liveworkspace/explorer/preview-fade';
import {
  loadThumbnail,
  markThumbnailBroken,
  peekThumbnail,
  thumbnailKey,
  type ThumbnailEntry,
} from '@/lib/thumbnail-cache';
import { ThumbnailLoader } from '@liveworkspace/workbench/components/panels/ThumbnailLoader';

// A cached SVG snapshot of a project (docs/specs/006-project/project-snapshots.md) so you can recognise it
// without opening it. Shared by every Explorer surface that lists
// projects: the full-page rows, the "Shared With Me" list, the team
// library, and the floating in-editor panel.
//
// The bytes come from the api worker's render-cache fetched through the
// authenticated client (an <img src> can't carry auth headers), then
// hung on an <img> via a blob URL. The project list endpoints stay
// lightweight (no element data); a thumbnail is fetched only once its
// row/card scrolls into view, so a long list never fires dozens of
// requests / server renders for things the user never reaches. While
// idle / loading it shows that sketch drawing itself (ThumbnailLoader);
// broken, the still sketch of an undrawn diagram (and, where there's
// room, says so). Same box throughout, so the layout never shifts, and an
// empty or access-denied project degrades gracefully. Settled snapshots
// live in a page-wide cache (lib/thumbnail-cache.ts), so a remount (a
// view switch, a folder, back to the Explorer) paints straight away.
//
// Size is controlled by the caller via `className` (a small box in a
// row, a large preview in a card); the <img> fills it with object-fit
// contain so the whole canvas stays visible at any aspect ratio.

type State = { status: 'idle' } | ThumbnailEntry;
// A fetch's outcome, tagged with the inputs it was fetched for.
type Loaded = ThumbnailEntry & { key: string };
const IDLE: State = { status: 'idle' };
const UNDRAWN: State = { status: 'broken' };

const DEFAULT_BOX =
  'h-7 w-9 rounded border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40';

export function ProjectThumbnail({
  ownerId,
  projectId,
  version,
  shareCode,
  offline = false,
  empty = false,
  className = DEFAULT_BOX,
  fallback,
}: {
  // Viewer identity for the authenticated fetch. Null while a guest id
  // is still resolving — we just hold the placeholder until it lands.
  ownerId: string | null;
  projectId: string;
  // The project's savedAt, forwarded as the cache-bust version so an
  // edited project re-fetches a fresh snapshot.
  version: number;
  // Present on a "shared with me" row (docs/specs/013-workspace/team-shared-projects.md): authorises the read via
  // the share code instead of ownership / team membership.
  shareCode?: string | null;
  // Offline Mode (docs/specs/006-project/offline-mode.md): an offline project has no server snapshot, so
  // show its app's logo with the Offline mark (LocalPreview) instead of fetching a thumbnail.
  offline?: boolean;
  // The list says nothing is drawn (docs/specs/006-project/project-snapshots.md): there is no snapshot to
  // ask for, so show the undrawn sketch at once and send no request.
  empty?: boolean;
  // Container sizing/appearance. Defaults to the compact row box; a card
  // passes a larger box (e.g. a full-width 16:9 area).
  className?: string;
  // Drawn in place of the empty sketch when there is no picture: another app's item, which this app's sketch
  // would misname (@liveworkspace/explorer/other-app-thumbnail).
  fallback?: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  // The latest outcome counts only for the inputs it was fetched for: anything else (a new version
  // still loading, no viewer yet) is idle, so an older version's picture is never shown.
  const fetchKey = thumbnailKey({
    ownerId: ownerId ?? '',
    projectId,
    version,
    shareCode: shareCode ?? null,
  });
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // Our own outcome first, else one the cache already holds for these
  // inputs (fetched by an earlier mount or another thumbnail).
  const state: State = empty
    ? UNDRAWN
    : loaded?.key === fetchKey
      ? loaded
      : (ownerId && peekThumbnail(fetchKey)) || IDLE;

  // A snapshot already in the cache when this thumbnail mounted (a view switch, a folder) paints at once, with no
  // loader and no fade.
  const [instantKey] = useState(() =>
    ownerId && peekThumbnail(fetchKey)?.status === 'ready' ? fetchKey : null,
  );
  const instant = instantKey === fetchKey;

  // Defer the fetch until the row/card is near the viewport.
  useEffect(() => {
    const el = ref.current;
    if (offline || empty || !el || visible) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [offline, empty, visible]);

  useEffect(() => {
    if (offline || empty || !visible || !ownerId || peekThumbnail(fetchKey)) return;
    let cancelled = false;
    // The cache owns the blob URL (and revokes it on eviction), so there is
    // nothing to release when this thumbnail unmounts.
    loadThumbnail({ ownerId, projectId, version, shareCode: shareCode ?? null })
      .then((entry) => {
        if (!cancelled) setLoaded({ ...entry, key: fetchKey });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: fetchKey, status: 'broken' });
      });
    return () => {
      cancelled = true;
    };
  }, [offline, empty, visible, ownerId, projectId, version, shareCode, fetchKey]);

  // Offline Mode (docs/specs/006-project/offline-mode.md): this app's logo and the Offline mark, on a wash of
  // the app's accent (the Explorer's LocalPreview, as its Offline rows draw it), no fetch, no snapshot.
  if (offline) {
    return (
      <span ref={ref} aria-hidden className={`flex shrink-0 overflow-hidden ${className}`}>
        <LocalPreview app="liveplanner" iconSize={16} mark className="h-full w-full" />
      </span>
    );
  }

  return (
    <span
      ref={ref}
      aria-hidden
      // `@container`, so the placeholder can decide by its OWN width
      // whether there is room for a caption: a card preview gets the
      // words, a row thumb gets the sketch alone.
      className={`@container relative flex shrink-0 items-center justify-center overflow-hidden text-slate-400 ${className}`}
    >
      {state.status === 'broken' ? (
        // The api saying there is no snapshot, which for a project you can
        // open means it has nothing drawn on it yet; the caption says so,
        // because a bare sketch in a big preview box reads as a broken image.
        (fallback ?? <BlankCanvasIllustration />)
      ) : (
        // Idle / loading: the sketch draws itself, so it never sits there looking like an empty one. The snapshot,
        // once fetched, waits invisible over it until the browser has decoded it, then fades in while the sketch
        // fades out beneath it (project-snapshots.md; the Explorer's PreviewFade: CSS on opacity, no timer, no
        // render). Its own box wears the snapshot's background colour, so the object-contain letterbox blends into
        // the preview rather than a generic slate fill, and fades in with it. A blob URL, so a plain <img>.
        <PreviewFade
          src={state.status === 'ready' ? state.src : null}
          instant={instant}
          backgroundColor={state.status === 'ready' ? state.backgroundColor : null}
          // Bytes the browser cannot draw (a malformed SVG): the undrawn sketch, never a broken-image glyph.
          onBroken={() => {
            markThumbnailBroken(fetchKey);
            setLoaded({ key: fetchKey, status: 'broken' });
          }}
          skeleton={<ThumbnailLoader seed={projectId} />}
          className="object-contain"
        />
      )}
    </span>
  );
}

// Placeholder shown when there's no snapshot: three columns of dashed
// cards, the smallest thing that still says "board". Scales with the
// box, capped so it stays a modest
// centred sketch in a card. Inlined so the component carries no
// cross-folder icon dependency (it's imported from both app/ and
// components/ surfaces).
function BlankCanvasIllustration() {
  return (
    <span className="flex h-full flex-col items-center justify-center gap-2 p-1">
      <svg
        viewBox="0 0 64 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-full max-h-20 w-auto text-slate-300 dark:text-slate-600"
      >
        {/* Three column headings over dashed cards: a board with nothing on
            it yet rather than a thumbnail of one that has. The box is plain
            so the caption under it stays readable. */}
        <path d="M4 4h16M24 4h16M44 4h16" />
        <rect x="4" y="10" width="16" height="10" rx="2.5" strokeDasharray="3 2.5" />
        <rect x="4" y="24" width="16" height="10" rx="2.5" strokeDasharray="3 2.5" />
        <rect x="24" y="10" width="16" height="10" rx="2.5" strokeDasharray="3 2.5" />
        <rect x="44" y="10" width="16" height="10" rx="2.5" strokeDasharray="3 2.5" />
      </svg>
      {/* Container-queried: only where the box is wide enough to hold
          the words without crowding the sketch (a card, not a row). */}
      <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 @min-[140px]:block">
        Nothing here yet
      </span>
    </span>
  );
}
