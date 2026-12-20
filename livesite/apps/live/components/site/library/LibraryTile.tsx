'use client';
// One tile of the Section Library (docs/specs/030-site/section-library.md "The panel"): the variant drawn at Desktop
// width and scaled into the tile, its name and, when the current page shows it, In Use. Pressed it inserts; dragged it
// carries the variant's id for a frame to drop. The picture is drawn only once the tile scrolls into view, so opening
// the panel draws only what shows.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { BREAKPOINT_WIDTHS, type Site } from '@livesite/design/site';
import { SiteFrame } from '../SiteFrame';
import { previewRender } from './library-preview';

/** The drag's data type: a library variant's id. */
export const VARIANT_DRAG_TYPE = 'application/x-livesite-variant';

const DESKTOP = BREAKPOINT_WIDTHS.desktop;
const noop = () => {};

function TilePreview({ site, previewKey }: { site: Site; previewKey: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    setWidth(box.clientWidth);
    const resize = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    resize.observe(box);
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return () => resize.disconnect();
    }
    const seen = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          seen.disconnect();
        }
      },
      { rootMargin: '200px 0px' },
    );
    seen.observe(box);
    return () => {
      resize.disconnect();
      seen.disconnect();
    };
  }, []);
  // Cheap once drawn: a variant's render is cached per theme, a component's kept while its words are the same.
  const render = useMemo(
    () => (shown ? previewRender(site, previewKey) : null),
    [shown, site, previewKey],
  );
  const scale = width / DESKTOP;
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      className="pointer-events-none relative aspect-[16/10] w-full overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
    >
      {render && width > 0 ? (
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: DESKTOP, transform: `scale(${scale})` }}
        >
          <SiteFrame
            render={render}
            breakpoint="desktop"
            width={DESKTOP}
            selectedSection={null}
            selectedNode={null}
            editingNode={null}
            interactive={false}
            onPick={noop}
          />
        </div>
      ) : null}
    </div>
  );
}

function LibraryTileImpl({
  site,
  previewKey,
  label,
  inUse,
  disabled,
  dragId,
  onInsert,
}: {
  site: Site;
  previewKey: string;
  label: string;
  inUse: boolean;
  disabled: boolean;
  /** The variant id a drag carries; absent, the tile is not draggable (a saved component). */
  dragId?: string;
  onInsert: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      draggable={!!dragId && !disabled}
      onDragStart={(e) => {
        if (!dragId) return;
        e.dataTransfer.setData(VARIANT_DRAG_TYPE, dragId);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={onInsert}
      aria-label={`Insert ${label}${inUse ? ', In Use' : ''}`}
      className="group flex w-full cursor-pointer flex-col gap-2 rounded-lg p-1.5 text-left transition-colors duration-micro hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-slate-800"
    >
      <TilePreview site={site} previewKey={previewKey} />
      <span className="flex min-h-6 items-center gap-2 px-0.5">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">
          {label}
        </span>
        {inUse ? (
          <span className="shrink-0 rounded-full bg-cyan-50 px-2 py-0.5 text-xs font-medium text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200">
            <span className="text-optical-line">In Use</span>
          </span>
        ) : null}
      </span>
    </button>
  );
}

export const LibraryTile = memo(LibraryTileImpl);
