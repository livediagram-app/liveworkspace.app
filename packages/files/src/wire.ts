// The wire of a file (liveworkspace/docs/specs/006-media/files.md "The API").

import type { Item } from '@liveworkspace/index-client';
import { isFileGroup, type FileGroup } from './kinds';

/** Where files are sent and read, on liveworkspace.app and, under the previews every app's router already forwards, on
 *  every app's own origin. */
export const FILES_API_PATH = '/api/previews/files';

/** A file's id, made by the browser that sends it, so a try made again is the same file: a UUID. */
export const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The largest file, on every tier: @liveworkspace/subscription's `fileMaxBytes`, written out so the service's refusal
 *  and a page that never loads the subscription code agree (wire.test.ts holds the two together). */
export const FILE_BYTES_MAX = 50 * 1024 * 1024;

/** A thumbnail's most bytes, and its longest side in pixels. */
export const FILE_THUMB_BYTES_MAX = 512 * 1024;
export const FILE_THUMB_SIDE = 960;

/** What the index keeps of a file, in its item's `summary.file`. */
export type FileSummary = {
  size: number;
  group: FileGroup;
  /** An image's or a video's own size. */
  width?: number;
  height?: number;
  /** A sound's or a film's length. */
  durationMs?: number;
  /** A PDF's pages. */
  pages?: number;
  /** When its thumbnail was last made: absent, it has none and its sign is drawn. */
  thumb?: number;
};

const count = (value: unknown, max: number): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max
    ? Math.round(value)
    : undefined;

export type FileMeta = Pick<FileSummary, 'width' | 'height' | 'durationMs' | 'pages'>;

/** What the browser measured of a file, each number checked: shown, never relied on. */
export function readFileMeta(value: unknown): FileMeta {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const width = count(v.width, 1_000_000);
  const height = count(v.height, 1_000_000);
  const durationMs = count(v.durationMs, 1_000 * 60 * 60 * 24 * 30);
  const pages = count(v.pages, 1_000_000);
  return {
    ...(width && height ? { width, height } : {}),
    ...(durationMs ? { durationMs } : {}),
    ...(pages ? { pages } : {}),
  };
}

/** A file item's own facts, or null for any other item. */
export function fileOf(item: Pick<Item, 'kind' | 'summary'>): FileSummary | null {
  if (item.kind !== 'file') return null;
  const file = item.summary.file as Partial<FileSummary> | undefined;
  return {
    ...readFileMeta(file),
    size: typeof file?.size === 'number' ? file.size : 0,
    group: isFileGroup(file?.group) ? file.group : 'other',
    ...(typeof file?.thumb === 'number' ? { thumb: file.thumb } : {}),
  };
}

/** `PUT <files>/:id`'s answer. `renamed`: its name was taken, so it is kept under another. */
export type FileUploaded = { item: Item; renamed: boolean };

/** `POST <files>/:id/ticket`'s answer: an address the browser itself can read the file at, until `expiresAt`. Every read
 *  of it is checked again. */
export type FileTicket = { url: string; expiresAt: number };
export const FILE_TICKET_MS = 6 * 60 * 60 * 1000;
/** The same address as a download, whatever the type. */
export const asDownload = (url: string): string => `${url}&download=1`;

/** Why an upload was refused. `too_large` and `full` carry the numbers. */
export const FILE_REFUSALS = {
  tooLarge: 'file_too_large',
  full: 'gallery_full',
  account: 'account_required',
  noFolder: 'folder_not_found',
  notIn: 'not_team_member',
} as const;

/** Where a file opens on liveworkspace.app, over the Explorer: its own address, for whoever may open it, and a share
 *  link's. Every app's Explorer opens it over the app, and copies these. */
export const FILE_PAGE_PATH = '/file';
export const filePagePath = (id: string): string => `${FILE_PAGE_PATH}/${encodeURIComponent(id)}`;
export const fileSharePath = (code: string): string =>
  `${FILE_PAGE_PATH}/share/${encodeURIComponent(code)}`;
