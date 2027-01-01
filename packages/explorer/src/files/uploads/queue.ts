// The uploads of one page (one-explorer.md "Uploading"): what was chosen or dropped, sent three at a time, each file's
// state kept until the panel is closed. No React: the panel reads `snapshot`, and the Explorer hears of each file added
// through `onAdded`. In a chunk of its own, fetched with the first file.

import {
  cleanFileName,
  FILE_BYTES_MAX,
  FILE_REFUSALS,
  fileSize,
  type FileMeta,
  type FileSummary,
  type FileUploaded,
  type FileGroup,
} from '@liveworkspace/files';
import { FileRefused, type UploadAsk } from '@liveworkspace/files/client';
import type { Item } from '@liveworkspace/index-client';

/** Where files go, and its name as the panel says it. */
export type UploadPlace = { teamId: string | null; folderId: string | null; name: string };

export type UploadState = 'waiting' | 'sending' | 'done' | 'failed' | 'too_large' | 'full';

export type UploadRow = {
  id: string;
  name: string;
  size: number;
  /** What it looks to be, for its sign until the service has looked at it. */
  group: FileGroup;
  place: UploadPlace;
  state: UploadState;
  sent: number;
  /** Kept under another name, as its own was taken. */
  renamed: boolean;
  /** Why it was not added, in words. */
  why: string | null;
  /** Whether sending it again could work. */
  retry: boolean;
  /** A picture of it, once one is drawn (an object URL of its thumbnail). */
  picture: string | null;
  /** Whose storage was full, as the service named it. */
  owner: string | null;
  item: Item | null;
};

export type UploadSnapshot = { rows: readonly UploadRow[]; active: boolean };

/** At most this many files on their way at once; the rest wait. */
export const UPLOADS_AT_ONCE = 3;

export type UploadsClient = {
  upload: (ask: UploadAsk) => Promise<FileUploaded>;
  describe: (id: string, thumb: Blob | null, meta: FileMeta) => Promise<FileSummary>;
};
export type DescribeFile = (
  file: File,
  signal?: AbortSignal,
) => Promise<{ meta: FileMeta; thumb: Blob | null }>;

export const UPLOAD_WHY = {
  dropped: 'The connection dropped',
  failed: 'Something went wrong',
  noFolder: 'That folder is gone',
  notIn: 'You’re not in this space any more',
  signIn: 'Sign in to add files',
  // One so near the most that both read the same says it is over.
  tooLarge: (size: number, limit: number) => {
    const [is, most] = [fileSize(size), fileSize(limit)];
    return `${is === most ? `Just over ${most}` : is}. Files can be up to ${most}.`;
  },
  full: (size: number) => `${fileSize(size)}. No room left.`,
} as const;

/** What a browser says a file is, which it has from the name: good enough for a sign. */
export function groupOfType(type: string): FileGroup {
  const [family] = type.split('/');
  if (family === 'image' || family === 'video' || family === 'audio') return family;
  return type === 'application/pdf' ? 'pdf' : 'other';
}

const number = (value: unknown, or: number): number => (typeof value === 'number' ? value : or);

/** What a refusal leaves a file as. Anything that may pass is worth trying again. */
export function refusedAs(
  error: unknown,
  size: number,
): Pick<UploadRow, 'state' | 'why' | 'retry' | 'owner'> {
  const failed = (why: string, retry: boolean) => ({
    state: 'failed' as const,
    why,
    retry,
    owner: null,
  });
  if (!(error instanceof FileRefused)) return failed(UPLOAD_WHY.failed, true);
  switch (error.code) {
    case FILE_REFUSALS.tooLarge:
      return {
        state: 'too_large',
        why: UPLOAD_WHY.tooLarge(size, number(error.detail.limit, FILE_BYTES_MAX)),
        retry: false,
        owner: null,
      };
    case FILE_REFUSALS.full:
      return {
        state: 'full',
        why: UPLOAD_WHY.full(size),
        retry: false,
        owner: typeof error.detail.owner === 'string' ? error.detail.owner : null,
      };
    case FILE_REFUSALS.account:
      return failed(UPLOAD_WHY.signIn, false);
    case FILE_REFUSALS.noFolder:
      return failed(UPLOAD_WHY.noFolder, false);
    case FILE_REFUSALS.notIn:
      return failed(UPLOAD_WHY.notIn, false);
    case 'offline':
    case 'upload_incomplete':
      return failed(UPLOAD_WHY.dropped, true);
    default:
      return failed(UPLOAD_WHY.failed, true);
  }
}

export type UploadQueue = ReturnType<typeof createUploadQueue>;

export function createUploadQueue({
  client,
  describe,
  onAdded,
  onDescribed,
}: {
  client: UploadsClient;
  describe: DescribeFile;
  onAdded?: (item: Item) => void;
  /** Its thumbnail and what was measured of it, once the service has them. */
  onDescribed?: (item: Item, file: FileSummary) => void;
}) {
  type Held = { row: UploadRow; file: File; stop: AbortController | null };
  let held: Held[] = [];
  let snapshot: UploadSnapshot = { rows: [], active: false };
  const listeners = new Set<() => void>();

  const busy = (row: UploadRow) => row.state === 'waiting' || row.state === 'sending';
  const say = () => {
    const rows = held.map((h) => h.row);
    snapshot = { rows, active: rows.some(busy) };
    for (const listener of listeners) listener();
  };
  const set = (h: Held, patch: Partial<UploadRow>) => {
    h.row = { ...h.row, ...patch };
    say();
  };
  const dropPicture = (h: Held) => {
    if (h.row.picture) URL.revokeObjectURL(h.row.picture);
  };

  async function send(h: Held) {
    const stop = new AbortController();
    h.stop = stop;
    set(h, { state: 'sending', sent: 0, why: null });
    // Its picture is drawn while it goes, from the file here, so neither waits for the other.
    const drawn = describe(h.file, stop.signal).then(
      (described) => {
        if (described.thumb && held.includes(h) && !h.row.picture)
          set(h, { picture: URL.createObjectURL(described.thumb) });
        return described;
      },
      () => null,
    );
    try {
      const { item, renamed } = await client.upload({
        id: h.row.id,
        file: h.file,
        name: h.row.name,
        teamId: h.row.place.teamId,
        folderId: h.row.place.folderId,
        onProgress: (sent) => {
          if (h.row.state === 'sending') set(h, { sent: Math.min(sent, h.row.size) });
        },
        signal: stop.signal,
      });
      h.stop = null;
      set(h, { state: 'done', sent: h.row.size, name: item.title, renamed, item });
      onAdded?.(item);
      void drawn
        .then(async (described) => {
          if (described)
            onDescribed?.(item, await client.describe(item.id, described.thumb, described.meta));
        })
        // Without one it is drawn with its sign.
        .catch(() => {});
    } catch (error) {
      h.stop = null;
      if (stop.signal.aborted || !held.includes(h)) return;
      set(h, { sent: 0, ...refusedAs(error, h.row.size) });
    } finally {
      pump();
    }
  }

  function pump() {
    let going = held.filter((h) => h.row.state === 'sending').length;
    for (const h of held) {
      if (going >= UPLOADS_AT_ONCE) return;
      if (h.row.state !== 'waiting') continue;
      going++;
      void send(h);
    }
  }

  const remove = (h: Held) => {
    h.stop?.abort();
    dropPicture(h);
    held = held.filter((x) => x !== h);
  };

  return {
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    snapshot: () => snapshot,

    /** Files for a place. Once everything before them has settled, they start the list again. */
    add: (files: readonly File[], place: UploadPlace): void => {
      if (files.length === 0) return;
      if (!snapshot.active) for (const h of held) remove(h);
      for (const file of files) {
        const tooLarge = file.size > FILE_BYTES_MAX;
        held.push({
          file,
          stop: null,
          row: {
            id: crypto.randomUUID(),
            name: cleanFileName(file.name),
            size: file.size,
            group: groupOfType(file.type),
            place,
            state: tooLarge ? 'too_large' : 'waiting',
            sent: 0,
            renamed: false,
            why: tooLarge ? UPLOAD_WHY.tooLarge(file.size, FILE_BYTES_MAX) : null,
            retry: false,
            picture: null,
            owner: null,
            item: null,
          },
        });
      }
      say();
      pump();
    },

    /** Sent again under the same id, so a try whose answer was lost is never a second file. */
    retry: (id: string): void => {
      const h = held.find((x) => x.row.id === id);
      if (!h || h.row.state !== 'failed') return;
      set(h, { state: 'waiting', why: null });
      pump();
    },

    /** Stops one on its way or waiting, and takes it off the list. */
    stop: (id: string): void => {
      const h = held.find((x) => x.row.id === id);
      if (!h || !busy(h.row)) return;
      remove(h);
      say();
      pump();
    },

    /** Stops what is left and empties the list. */
    clear: (): void => {
      for (const h of held) remove(h);
      say();
    },
  };
}
