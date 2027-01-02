'use client';

// The phone's strip of the files around the image shown (liveworkspace/docs/specs/006-media/file-viewer.md "By width"): each
// a small square, the one shown ringed and kept in the middle. Only those near it are drawn.
import { useLayoutEffect, useRef } from 'react';
import { fileGlyph } from '@liveworkspace/files';
import type { ViewerFile } from '../types';
import { FILE_ICONS } from './glyphs';

/** Files drawn each side of the one shown. */
const AROUND = 20;

export function FileStrip({
  files,
  at,
  onOpen,
}: {
  files: readonly ViewerFile[];
  at: number;
  onOpen: (id: string) => void;
}) {
  const strip = useRef<HTMLElement>(null);
  const shown = useRef<HTMLButtonElement>(null);
  const openId = files[at]?.id;
  useLayoutEffect(() => {
    const el = strip.current;
    const tile = shown.current;
    if (el && tile) el.scrollLeft = tile.offsetLeft - (el.clientWidth - tile.offsetWidth) / 2;
  }, [openId]);
  const near = files.slice(Math.max(0, at - AROUND), at + AROUND + 1);
  return (
    <nav
      ref={strip}
      aria-label="Files"
      className="absolute inset-x-0 bottom-0 overflow-x-auto overscroll-contain [scrollbar-width:none]"
    >
      <div className="mx-auto flex w-max gap-2 px-4 pb-3 pt-2">
        {near.map((file) => {
          const here = file.id === openId;
          const Sign = FILE_ICONS[fileGlyph(file.name, file.file.group)];
          return (
            <button
              key={file.id}
              ref={here ? shown : undefined}
              type="button"
              aria-label={`Open ${file.name}`}
              aria-current={here ? 'true' : undefined}
              onClick={() => onOpen(file.id)}
              className={`flex size-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-white/10 text-white/85 outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                here ? 'ring-2 ring-white' : 'opacity-70'
              }`}
            >
              {file.thumb ?? <Sign size={18} aria-hidden />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
