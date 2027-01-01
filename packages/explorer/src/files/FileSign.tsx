'use client';

// A file's mark, where an app's item has its app's logo (one-explorer.md "Files"): the sign of what it is, in slate,
// named by its word ("PDF"). Everywhere an item's mark is drawn asks `ItemMark`, which tells the two apart.

import { memo } from 'react';
import { FILE_APP, FILE_KIND } from '@liveworkspace/index-client';
import { fileGlyph, fileOf, type FileGlyph } from '@liveworkspace/files';
import { Tooltip } from '@liveworkspace/ui';
import { AppMark } from '../explorer/badges';
import { FILE_GLYPHS } from '../ui/file-icons';
import { itemWord, type MarkedItem } from '../words';

/** The sign of a file, from its name and what its bytes are. An item with no summary (an Inbox row) goes by its name. */
export const glyphOfFile = (item: Pick<MarkedItem, 'title' | 'summary'>): FileGlyph =>
  fileGlyph(item.title, fileOf({ kind: FILE_KIND, summary: item.summary ?? {} })!.group);

export const FileSign = memo(function FileSign({
  glyph,
  size = 16,
}: {
  glyph: FileGlyph;
  size?: number;
}) {
  const Icon = FILE_GLYPHS[glyph];
  return (
    <span data-file-sign={glyph} className="inline-flex shrink-0">
      <Icon size={size} />
    </span>
  );
});

/** What an item is, at a glance: its app's logo in its colour, or a file's sign in slate. */
export function ItemMark({ item, size = 16 }: { item: MarkedItem; size?: number }) {
  if (item.app !== FILE_APP) return <AppMark app={item.app} size={size} />;
  const word = itemWord(item);
  return (
    <Tooltip label={word}>
      <span
        data-app-mark={FILE_APP}
        className="inline-flex shrink-0 items-center justify-center text-slate-600 dark:text-slate-300"
        style={{ width: size, height: size }}
      >
        <FileSign glyph={glyphOfFile(item)} size={size} />
        <span className="sr-only">{word}</span>
      </span>
    </Tooltip>
  );
}
