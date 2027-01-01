'use client';

// Most Used Images and File Storage on a space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's Dashboard"): the space's pictures placed by the most items, three to a row with a use badge, each opening
// Assets › Images at itself; and the bytes of its pictures and its files all told, against the limit with Pro on, split by format. Both
// read the one Gallery read the Assets tab shares (library/gallery-cache.ts); each picture's bytes load only as its
// tile nears the screen, four at a time across the page (library/blobs.ts).

import type { SpaceDashFiles } from '@liveworkspace/index-client';
import { memo, useMemo } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { useBlobUrl } from '../../library/blobs';
import { imageName, isUnchecked } from '../../library/gallery-filter';
import type { GalleryHost } from '../../library/types';
import { ImageIcon } from '../../ui/library-icons';
import type { ExplorerView } from '../../views';
import { useExplorer } from '../context';
import { CardLink, DashLink } from './DashLink';
import { DashCard, DashUnread } from './DashCard';
import { BarSkeleton, TilesSkeleton } from './DashSkeleton';
import {
  bytesWords,
  storageSplit,
  topImages,
  type StorageFormat,
  type TopImage,
} from './dash-model';
import type { DashGallery } from './useSpaceDash';

export function ImagesCard({
  gallery,
  host,
  team,
  assets,
}: {
  gallery: DashGallery;
  host: GalleryHost | undefined;
  team: string | null;
  /** Assets › Images, where the heading leads. */
  assets: ExplorerView;
}) {
  const { words } = useExplorer();
  const ranked = useMemo(
    () =>
      gallery.status === 'ready' && gallery.read.images
        ? topImages(gallery.read.images, gallery.read.usage)
        : null,
    [gallery],
  );
  const loading = gallery.status === 'loading';
  // A picture whose uses couldn't be checked (the index unreached) is never counted as unused.
  const unchecked =
    gallery.status === 'ready' &&
    (gallery.read.images ?? []).some((i) => isUnchecked(gallery.read.usage, i.id));
  const count =
    ranked && ranked.items > 0
      ? `in ${ranked.items.toLocaleString()} ${ranked.items === 1 ? words.lowerOne : words.lowerMany}`
      : null;
  return (
    <DashCard
      id="images"
      title="Most Used Images"
      count={count}
      busy={loading}
      link={<CardLink view={assets} label="Assets" />}
    >
      {/* Every state stands in the skeleton's box, the tiles' full room, so the cards under it never move when the
          read lands, whatever it brings (Work Tracker 1719); a message sits in its middle. */}
      <div className="grid [&>*]:[grid-area:1/1]">
        <TilesSkeleton ghost={!loading} />
        {loading ? null : gallery.status === 'failed' ? (
          <div className="self-center">
            <Callout tone="error">Couldn’t load the pictures.</Callout>
          </div>
        ) : ranked && ranked.top.length === 0 && unchecked ? (
          // Pictures there, but which are used couldn't be checked: never "No pictures in use yet".
          <div className="self-center">
            <DashUnread>Couldn’t check which pictures are used.</DashUnread>
          </div>
        ) : !ranked || ranked.top.length === 0 || !host ? (
          <div className="self-center">
            <CompactEmptyState
              icon={<ImageIcon />}
              title="No pictures in use yet"
              description="Pictures placed in this space’s work gather here, the most used first."
            />
          </div>
        ) : (
          // On a phone one row of three, as the design's phone draws it: a fourth would stand alone on a second row.
          <ul className="m-0 grid list-none grid-cols-3 gap-2 self-start p-0 @max-2xl:[&>li:nth-child(n+4)]:hidden">
            {ranked.top.map((top) => (
              <li key={top.image.id} className="min-w-0">
                <ImageTile top={top} host={host} team={team} words={words} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashCard>
  );
}

const ImageTile = memo(function ImageTile({
  top,
  host,
  team,
  words,
}: {
  top: TopImage;
  host: GalleryHost;
  team: string | null;
  words: { lowerOne: string; lowerMany: string };
}) {
  const { image, uses } = top;
  const { ref, state } = useBlobUrl<HTMLSpanElement>(image.id, (signal) =>
    host.imageBlob(image, signal),
  );
  const name = imageName(image);
  const view: ExplorerView = team
    ? { kind: 'gallery', team, at: image.id }
    : { kind: 'gallery', at: image.id };
  return (
    <DashLink
      view={view}
      pick="Dashboard.Images"
      label={`${name}, used in ${uses} ${uses === 1 ? words.lowerOne : words.lowerMany}`}
      className="group/tile relative block overflow-hidden rounded-[10px] ring-1 ring-slate-200 transition duration-micro hover:shadow-md hover:ring-2 hover:ring-brand-400 dark:ring-slate-700 dark:hover:ring-brand-400/70"
    >
      <span
        ref={ref}
        aria-hidden
        className="block aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900"
      >
        {state.status === 'ready' ? (
          <img src={state.src} alt="" draggable={false} className="h-full w-full object-cover" />
        ) : state.status === 'broken' ? (
          <span className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-500">
            <ImageIcon />
          </span>
        ) : (
          <span className="block h-full w-full bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800" />
        )}
      </span>
      {/* Hover is a wash of the brand's colour over the picture, never a zoom: a small thumbnail scaled up blurs. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-brand-500/0 transition-colors duration-micro group-hover/tile:bg-brand-500/10"
      />
      <span
        aria-hidden
        className="absolute bottom-1.5 right-1.5 inline-flex h-5 items-center rounded-full bg-slate-900/75 px-[7px] text-[11px] font-semibold tabular-nums text-white backdrop-blur-sm"
      >
        <span className="text-optical-line">{uses}×</span>
      </span>
    </DashLink>
  );
});

// Each format's swatch, light and dark: the brand's blue for the commonest, calm distinct hues after it.
const FORMAT_FILL: Record<StorageFormat, string> = {
  PNG: 'bg-brand-600 dark:bg-brand-400',
  JPEG: 'bg-emerald-600 dark:bg-emerald-400',
  SVG: 'bg-orange-500 dark:bg-orange-400',
  GIF: 'bg-violet-600 dark:bg-violet-400',
  WebP: 'bg-teal-600 dark:bg-teal-400',
  Other: 'bg-slate-400 dark:bg-slate-500',
  // Slate is the files' own colour everywhere in the Explorer.
  Files: 'bg-slate-700 dark:bg-slate-200',
};

export function StorageCard({
  gallery,
  files,
  waiting,
  limit,
  to,
  toLabel,
}: {
  gallery: DashGallery;
  /** The files the space keeps; undefined while the dashboard's read is on its way, or from an older index. */
  files: SpaceDashFiles | undefined;
  /** The dashboard's read is still on its way: the total waits for it, so it never jumps. */
  waiting: boolean;
  /** The space's File Storage limit with Pro on; null without one to show. */
  limit: number | null;
  to: ExplorerView;
  toLabel: string;
}) {
  const split = useMemo(
    () =>
      gallery.status === 'ready' && gallery.read.images
        ? storageSplit(gallery.read.images, files)
        : null,
    [gallery, files],
  );
  const loading = gallery.status === 'loading' || waiting;
  // The bar is the share of the limit used, each format its part of that; without a limit, the formats fill it.
  const whole = limit && split ? Math.max(limit, split.total) : (split?.total ?? 0);
  return (
    <DashCard
      id="storage"
      title="File Storage"
      busy={loading}
      link={<CardLink view={to} label={toLabel} />}
    >
      {loading ? (
        <BarSkeleton />
      ) : !split ? (
        <Callout tone="error">Couldn’t load the storage used.</Callout>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[22px] font-bold leading-7 tracking-[-0.01em] text-slate-900 dark:text-slate-100">
              {bytesWords(split.total)}
            </span>
            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">
              {limit
                ? `of ${bytesWords(limit)}`
                : `in ${split.count.toLocaleString()} ${split.count === 1 ? 'file' : 'files'}`}
            </span>
          </p>
          <span
            role="img"
            aria-label={
              limit
                ? `${bytesWords(split.total)} used of ${bytesWords(limit)}`
                : `${bytesWords(split.total)} in ${split.count} ${split.count === 1 ? 'file' : 'files'}`
            }
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            {whole > 0
              ? split.parts.map((part) => (
                  <span
                    key={part.format}
                    className={`h-full ${FORMAT_FILL[part.format]} not-first:border-l-2 not-first:border-white dark:not-first:border-slate-800`}
                    style={{ width: `${Math.max(1, (part.bytes / whole) * 100)}%` }}
                  />
                ))
              : null}
          </span>
          {split.parts.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1.5 p-0">
              {split.parts.map((part) => (
                <li
                  key={part.format}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
                >
                  <span
                    aria-hidden
                    className={`size-2 rounded-[2px] ${FORMAT_FILL[part.format]}`}
                  />
                  {part.format}
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                    {bytesWords(part.bytes)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-xs text-slate-500 dark:text-slate-400">No files yet.</p>
          )}
        </div>
      )}
    </DashCard>
  );
}
