// What Details and the cards say of a file (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows").

import { extensionOf, fileSize, fileTypeLine } from '@liveworkspace/files';
import { DAY_MONTH_YEAR } from '@liveworkspace/ui/date-format';
import type { OpenedFacts } from './frame';
import type { Failure } from './failure';
import type { ViewerFile } from './types';

/** A length as it is said: "1 min 42 s", "1 h 2 min". */
export function lengthWords(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1_000));
  const h = Math.floor(total / 3_600);
  const min = Math.floor(total / 60) % 60;
  const s = total % 60;
  const parts = h > 0 ? [`${h} h`, min && `${min} min`] : [min && `${min} min`, s && `${s} s`];
  return parts.filter(Boolean).join(' ') || '0 s';
}

const pagesWords = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'page' : 'pages'}`;

export type Fact = { label: string; value: string };

/** Details' rows, in order: what isn't known is left out. */
export function factsOf({ name, file, addedBy, addedAt, folder }: ViewerFile, opened: OpenedFacts) {
  const pages = file.pages ?? opened.pages;
  const length = pages
    ? pagesWords(pages)
    : file.durationMs
      ? lengthWords(file.durationMs)
      : opened.lines;
  const rows: (Fact | null)[] = [
    { label: 'Type', value: fileTypeLine(name, file.group) },
    { label: 'Size', value: fileSize(file.size) },
    file.width && file.height
      ? { label: 'Dimensions', value: `${file.width} × ${file.height}` }
      : null,
    length ? { label: 'Length', value: length } : null,
    addedBy ? { label: 'Added By', value: addedBy } : null,
    { label: 'Added', value: DAY_MONTH_YEAR.format(addedAt) },
    folder ? { label: 'Folder', value: folder } : null,
  ];
  return rows.filter((row) => row !== null);
}

/** An image is exported; every other file is downloaded. */
export const downloadWord = ({ file }: ViewerFile): 'Export' | 'Download' =>
  file.group === 'image' ? 'Export' : 'Download';

/** The extension as a card's sign says it. */
export const signWord = (name: string): string => extensionOf(name).slice(0, 5).toUpperCase();

const SHOWN_AS = {
  image: 'Image',
  pdf: 'PDF',
  video: 'Video',
  audio: 'Audio',
  text: 'File',
  other: 'File',
} as const;

export type CardWords = { title: string; line: string; does: 'download' | 'again' | 'nothing' };

/** What the card in a file's place says: a file with no preview (`why` null), or one that isn't shown. */
export function cardWords(f: ViewerFile, why: Failure | null): CardWords {
  switch (why) {
    case null:
      return {
        title: f.name,
        line: `${fileTypeLine(f.name, f.file.group)} · ${fileSize(f.file.size)}. This type has no preview, so download it to open it.`,
        does: 'download',
      };
    case 'broken':
      return {
        title: `This ${SHOWN_AS[f.file.group]} Can’t Be Shown`,
        line: `The file may be damaged. You can still ${downloadWord(f).toLowerCase()} it and try another app.`,
        does: 'download',
      };
    case 'locked':
      return {
        title: 'This PDF Has a Password',
        line: 'Download it, then open it with its password.',
        does: 'download',
      };
    case 'offline':
      return {
        title: 'This File Didn’t Open',
        line: 'Check your connection, then try again.',
        does: 'again',
      };
    case 'gone':
      return {
        title: 'This File Isn’t Here Anymore',
        line: 'It was deleted, or is no longer shared with you.',
        does: 'nothing',
      };
  }
}
