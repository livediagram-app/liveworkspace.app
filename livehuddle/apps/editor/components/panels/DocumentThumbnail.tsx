'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppearance } from '@livehuddle/ui';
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

// A cached SVG snapshot of a document (docs/specs/006-document/document-snapshots.md) so you can recognise it
// without opening it. Shared by every Explorer surface that lists
// documents: the full-page rows, the "Shared With Me" list, the team
// library, and the floating in-editor panel.
//
// The bytes come from the api worker's render-cache fetched through the
// authenticated client (an <img src> can't carry auth headers), then
// hung on an <img> via a blob URL. The document list endpoints stay
// lightweight (no element data); a thumbnail is fetched only once its
// row/card scrolls into view, so a long list never fires dozens of
// requests / server renders for things the user never reaches. While
// idle / loading it shows that sketch drawing itself (ThumbnailLoader);
// broken, the still sketch of an undrawn diagram (and, where there's
// room, says so). Same box throughout, so the layout never shifts, and an
// empty or access-denied document degrades gracefully. Settled snapshots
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

export function DocumentThumbnail({
  ownerId,
  documentId,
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
  documentId: string;
  // The document's savedAt, forwarded as the cache-bust version so an
  // edited document re-fetches a fresh snapshot.
  version: number;
  // Present on a "shared with me" row (docs/specs/013-workspace/team-shared-documents.md): authorises the read via
  // the share code instead of ownership / team membership.
  shareCode?: string | null;
  // Offline Mode (docs/specs/006-document/offline-mode.md): an offline document has no server snapshot, so
  // show its app's logo with the Offline mark (LocalPreview) instead of fetching a thumbnail.
  offline?: boolean;
  // The list says nothing is drawn (docs/specs/006-document/document-snapshots.md): there is no snapshot to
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
  // Drawn in the viewer's half (document-snapshots.md "In the viewer's half"): a switch of appearance is a new key.
  const { appearance } = useAppearance();
  const fetchKey = thumbnailKey({
    ownerId: ownerId ?? '',
    documentId,
    version,
    shareCode: shareCode ?? null,
    appearance,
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
    loadThumbnail({ ownerId, documentId, version, shareCode: shareCode ?? null, appearance })
      .then((entry) => {
        if (!cancelled) setLoaded({ ...entry, key: fetchKey });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: fetchKey, status: 'broken' });
      });
    return () => {
      cancelled = true;
    };
  }, [offline, empty, visible, ownerId, documentId, version, shareCode, appearance, fetchKey]);

  // Offline Mode (docs/specs/006-document/offline-mode.md): this app's logo and the Offline mark, on a wash of
  // the app's accent (the Explorer's LocalPreview, as its Offline rows draw it), no fetch, no snapshot.
  if (offline) {
    return (
      <span ref={ref} aria-hidden className={`flex shrink-0 overflow-hidden ${className}`}>
        <LocalPreview app="livehuddle" iconSize={16} mark className="h-full w-full" />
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
        // No picture: an empty Space (the list says so), or one whose snapshot is missing or failed; the caption
        // says which, because a bare sketch in a big preview box reads as a broken image.
        (fallback ?? <BlankCanvasIllustration empty={empty === true} />)
      ) : (
        // Idle / loading: the sketch draws itself, so it never sits there looking like an empty one. The snapshot,
        // once fetched, waits invisible over it until the browser has decoded it, then fades in while the sketch
        // fades out beneath it (document-snapshots.md; the Explorer's PreviewFade: CSS on opacity, no timer, no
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
          skeleton={<ThumbnailLoader seed={documentId} />}
          className="object-contain"
        />
      )}
    </span>
  );
}

// Placeholder shown when there's no snapshot: a Space's floor plan, not yet built (docs/specs/006-document/
// document-snapshots.md): a room's walls with a doorway and its door's swing, a wall part-way across, and the Avatar
// Pad you arrive on, dashed as a plan still to build rather than a thumbnail of one that is. It took livediagram's
// three nodes and two arrows with it, which read as a diagram in a list of Spaces. Same 64 x 40 box as the loader, so
// a card never changes size; capped so it stays a modest centred sketch in a card. Inlined so the component carries
// no cross-folder icon dependency (it's imported from both app/ and components/ surfaces).
// Captioned "Nothing built yet" only when the list says the Space is empty; a picture that failed or is not there
// says "No preview yet", since the Space may be full (document-snapshots.md "Degrades gracefully").
function BlankCanvasIllustration({ empty }: { empty: boolean }) {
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
        data-testid="blank-space-plan"
        className="h-full max-h-20 w-auto text-slate-300 dark:text-slate-600"
      >
        {/* The room's walls, open at the front for its door, and a wall part-way across it. */}
        <path d="M39 36H4V4h56v32h-10" strokeDasharray="3 2.5" />
        <path d="M32 4v15" strokeDasharray="3 2.5" />
        {/* The door's leaf standing open and its swing. */}
        <path d="M39 36v-10" />
        <path d="M39 26a10 10 0 0 1 10 10" strokeWidth="1" />
        {/* The Avatar Pad, where you arrive. */}
        <circle cx="17" cy="22" r="5.5" strokeDasharray="2.5 2" />
        <circle cx="17" cy="22" r="1.4" />
      </svg>
      {/* Container-queried: only where the box is wide enough to hold
          the words without crowding the sketch (a card, not a row). */}
      <span className="hidden text-[11px] font-medium text-slate-500 dark:text-slate-400 @min-[140px]:block">
        {empty ? 'Nothing built yet' : 'No preview yet'}
      </span>
    </span>
  );
}
