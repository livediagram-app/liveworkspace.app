'use client';
// A page of the site in a window (docs/specs/040-publishing/timed-changes.md "Closed for the Holidays", "Picking a
// part"): drawn by the published build's renderer with what is being set laid over it, in a frame of its own, so the
// page meets none of the editor's styles and runs nothing. Scaled to fit at a desktop's width, or a phone's own; its
// parts can be pressed while one is being picked.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { builtMarkup, setSrcdoc } from '@livesites/ui';
import { layParts, type PartPick, type Site, type TimedPart } from '@livesites/design/site';
import { previewPage } from '@livesites/site-build';
import { useConceptDrawer } from '@/lib/concept-drawer';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useConnectedReads } from '../site/connected/useConnectedReads';
import { deferPictures, fillPictures } from '../site/pictures/site-pictures';
import { PREVIEW_SANDBOX } from '../site/preview/PreviewFrame';
import { wirePicking, type PickHandlers } from './pick-page';

const DESKTOP_WIDTH = 1120;
/** Under this the frame is a phone's: its own width, with no scaling. */
const PHONE_UNDER = 480;
const REDRAW_MS = 120;

export function PickPage({
  site,
  pageId,
  parts,
  picking,
  onPick,
  onStop,
  label,
}: {
  site: Site;
  pageId: string;
  /** What is being set, shown as it is typed. */
  parts: readonly TimedPart[];
  picking: boolean;
  onPick: (pick: PartPick) => void;
  onStop: () => void;
  label: string;
}) {
  const ownerId = useOptionalEditorContext()?.selfParticipant?.id ?? null;
  const connected = useConnectedReads(site);
  const concepts = useConceptDrawer(site.sections.some((s) => s.kind === 'concept'));
  const html = useMemo(
    () =>
      readAt(concepts, () => {
        const over = layParts(site, parts);
        return previewPage(over.site, pageId, {
          pageHref: () => '#',
          connected,
          notice: over.notice,
          marks: {
            nodes: parts.flatMap((p) =>
              p.kind === 'part' && p.target.nodeId ? [p.target.nodeId] : [],
            ),
            notice: over.notice !== null,
          },
        }).html;
      }),
    [site, pageId, parts, connected, concepts],
  );
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const read = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const handlers = useRef<PickHandlers>({ site, picking, onPick, onStop });
  useEffect(() => {
    handlers.current = { site, picking, onPick, onStop };
    frame.current?.contentDocument?.documentElement?.toggleAttribute('data-ls-picking', picking);
    if (picking) frame.current?.focus({ preventScroll: true });
  }, [site, picking, onPick, onStop]);
  const drawn = useRef<{ html: string; page: string } | null>(null);
  useEffect(() => {
    const el = frame.current;
    if (!el || drawn.current?.html === html) return;
    const samePage = drawn.current?.page === pageId;
    const t = setTimeout(
      () => {
        const y = samePage ? (el.contentWindow?.scrollY ?? 0) : 0;
        el.addEventListener(
          'load',
          () => {
            const doc = el.contentDocument;
            if (!doc) return;
            wirePicking(doc, handlers);
            fillPictures(doc, ownerId);
            if (y) el.contentWindow?.scrollTo(0, y);
          },
          { once: true },
        );
        setSrcdoc(el, builtMarkup(deferPictures(html)));
        drawn.current = { html, page: pageId };
      },
      drawn.current ? REDRAW_MS : 0,
    );
    return () => clearTimeout(t);
  }, [html, pageId, ownerId]);
  const phone = room.width > 0 && room.width < PHONE_UNDER;
  const width = phone ? room.width : DESKTOP_WIDTH;
  const scale = room.width ? Math.min(1, room.width / width) : 1;
  return (
    <div ref={box} className="relative size-full overflow-hidden bg-white">
      <iframe
        ref={frame}
        title={label}
        // Tab walks the page's parts while one is being picked, and passes it by otherwise: its links go nowhere.
        tabIndex={picking ? 0 : -1}
        sandbox={PREVIEW_SANDBOX}
        data-timed-page=""
        className="absolute left-0 top-0 origin-top-left border-0 bg-white outline-none"
        style={{
          width,
          height: room.height ? room.height / scale : '100%',
          transform: `scale(${scale})`,
        }}
      />
    </div>
  );
}
