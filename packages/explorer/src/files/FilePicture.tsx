'use client';

// A file's picture on its card and its row (one-explorer.md "Files"): a photo or a frame of a film as it is, a PDF's
// first page standing on slate, a sound's waves, and the sign and extension of anything with no picture. The box it is
// given says how much of it is drawn (a container query), since a row, a widget and a card all ask for the same one. In a
// chunk of its own, fetched with the first file on screen.

import type { ReactNode } from 'react';
import { extensionOf, fileClock, fileGlyph, fileOf, type FileGlyph } from '@liveworkspace/files';
import type { Item } from '@liveworkspace/index-client';
import { PlayIcon } from '../ui/file-icons';
import type { RenderThumbnail } from '../types';
import { FileSign } from './FileSign';
import { pictured } from './pictured';

// Shown once the box is a card's, not a row's.
const CARD_ONLY = 'hidden @[6rem]:flex';
const ROW_ONLY = 'flex @[6rem]:hidden';
const PLAIN = 'bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-300';

// A wave's bars, in % of its height: the same for every sound, so none claims to be its own.
const WAVE = [
  18, 44, 26, 62, 88, 52, 34, 74, 100, 60, 30, 54, 82, 46, 24, 66, 92, 50, 36, 70, 42, 20,
];

function Wave({ bars, className, bar }: { bars: number; className: string; bar: string }) {
  return (
    <span aria-hidden className={`items-center ${className}`}>
      {WAVE.slice(0, bars).map((height, i) => (
        <span
          key={i}
          className={`rounded-full bg-slate-400/70 dark:bg-slate-500 ${bar}`}
          style={{ height: `${height}%` }}
        />
      ))}
    </span>
  );
}

/** A file with no picture: its sign, over its extension on a card. */
export function FilePlain({ name, glyph }: { name: string; glyph: FileGlyph }) {
  const ext = extensionOf(name);
  if (glyph === 'audio')
    return (
      <span className={`flex size-full items-center justify-center ${PLAIN}`}>
        <Wave bars={6} className={`${ROW_ONLY} h-3.5 gap-0.5`} bar="w-0.5" />
        <Wave bars={22} className={`${CARD_ONLY} h-11 gap-1`} bar="w-[3px]" />
      </span>
    );
  return (
    <span className={`flex size-full items-center justify-center ${PLAIN}`}>
      <span className={ROW_ONLY}>
        <FileSign glyph={glyph} size={14} />
      </span>
      <span className={`${CARD_ONLY} flex-col items-center justify-center gap-2 pb-3`}>
        <FileSign glyph={glyph} size={38} />
        {ext ? <span className="text-xs font-semibold uppercase tracking-wide">{ext}</span> : null}
      </span>
    </span>
  );
}

// A4 upright, for a PDF whose page's size nobody measured.
const PAGE_ASPECT = 595 / 842;

/** A file's picture in its place: a photo or a film's frame whole in the box, a page standing on slate. */
export function FileDrawn({
  glyph,
  aspect = PAGE_ASPECT,
  durationMs,
  children,
}: {
  glyph: FileGlyph;
  aspect?: number;
  durationMs?: number;
  children: ReactNode;
}) {
  if (glyph === 'pdf')
    return (
      <span className="flex size-full justify-center overflow-hidden bg-slate-100 pt-0.5 @[6rem]:pt-3 dark:bg-slate-700">
        <span
          className="block h-max w-[61%] [&_img]:object-cover [&_img]:object-top shrink-0 overflow-hidden bg-white @[6rem]:w-[54%] @[6rem]:shadow-[0_1px_6px_rgb(15_23_42/0.18)]"
          style={{ aspectRatio: aspect }}
        >
          {children}
        </span>
      </span>
    );
  return (
    <span className="relative isolate block size-full">
      <span
        // Whole in the box whatever the host's own fit, which for its snapshots may be a letterbox.
        className={`block size-full [&_img]:object-cover ${glyph === 'image' || glyph === 'video' ? '[&_img]:object-center' : '[&_img]:object-top'}`}
      >
        {children}
      </span>
      {glyph === 'video' ? (
        <>
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 z-10 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/65 text-white @[6rem]:size-10"
          >
            <span className={ROW_ONLY}>
              <PlayIcon size={8} />
            </span>
            <span className={CARD_ONLY}>
              <PlayIcon size={18} />
            </span>
          </span>
          {durationMs ? (
            <span
              className={`absolute bottom-10 right-2 z-10 rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white ${CARD_ONLY}`}
            >
              {fileClock(durationMs)}
            </span>
          ) : null}
        </>
      ) : null}
    </span>
  );
}

export function FilePicture({
  item,
  size,
  host,
}: {
  item: Item;
  size: 'row' | 'card';
  host: RenderThumbnail;
}): ReactNode {
  const file = fileOf(item);
  if (!file) return null;
  const glyph = fileGlyph(item.title, file.group);
  const shown = pictured(item);
  const drawn = shown ? host(shown, size) : null;
  return (
    <span
      data-file-picture={glyph}
      data-file-drawn={drawn ? '' : undefined}
      className="@container relative block size-full overflow-hidden"
    >
      {drawn ? (
        <FileDrawn
          glyph={glyph}
          aspect={file.width && file.height ? file.width / file.height : undefined}
          durationMs={file.durationMs}
        >
          {drawn}
        </FileDrawn>
      ) : (
        <FilePlain name={item.title} glyph={glyph} />
      )}
    </span>
  );
}
