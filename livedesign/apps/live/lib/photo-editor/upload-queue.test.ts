import { describe, expect, it, vi } from 'vitest';
import type { PhotoBlobEntry } from '@livedesign/api-schema';
import { batchesOf, PhotoUploadQueue, RETRY_DELAYS_MS, type UploadTransport } from './upload-queue';

// Pending uploads and the save gate (docs/specs/031-photo/photo-store.md "Committing an edit").

const blob = (n: number, size = 4): PhotoBlobEntry => ({
  id: `b${n}`.padEnd(22, 'x'),
  type: 'image/png',
  bytes: new Uint8Array(size),
});

function transport(over: Partial<UploadTransport> = {}) {
  const uploaded: string[][] = [];
  const t: UploadTransport = {
    held: vi.fn(async () => new Set<string>()),
    adopt: vi.fn(async () => {}),
    upload: vi.fn(async (_tab: string, entries: readonly PhotoBlobEntry[]) => {
      uploaded.push(entries.map((e) => e.id));
    }),
    ...over,
  };
  return { t, uploaded };
}

const noWait = () => Promise.resolve();

describe('the upload queue', () => {
  it('uploads, skipping what the tab holds, and settles the save gate', async () => {
    const q = new PhotoUploadQueue(noWait);
    const { t, uploaded } = transport({ held: vi.fn(async () => new Set([blob(1).id])) });
    q.setTransport(t);
    const states: string[] = [];
    q.onState((_tab, s) => states.push(s));
    q.enqueue('tab', [blob(1), blob(2)]);
    expect(q.pending('tab')).toBe(true);
    await q.whenSettled('tab');
    expect(uploaded).toEqual([[blob(2).id]]);
    expect(q.pending('tab')).toBe(false);
    expect(q.stateOf('tab')).toBe('idle');
    expect(states).toEqual(['uploading', 'idle']);
    await expect(q.whenSettled('other')).resolves.toBeUndefined();
    q.enqueue('tab', []);
  });

  it('retries with backoff, then fails until retried', async () => {
    const waits: number[] = [];
    const q = new PhotoUploadQueue(async (ms) => {
      waits.push(ms);
    });
    let fail = true;
    const { t } = transport({
      upload: vi.fn(async () => {
        if (fail) throw new Error('offline');
      }),
    });
    q.setTransport(t);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    q.enqueue('tab', [blob(3)]);
    await vi.waitFor(() => expect(q.stateOf('tab')).toBe('failed'));
    expect(waits).toEqual([...RETRY_DELAYS_MS]);
    const settled = q.whenSettled('tab');
    fail = false;
    q.retry('tab');
    await settled;
    expect(q.stateOf('tab')).toBe('idle');
    q.retry('tab');
    q.retry('nothing');
    warn.mockRestore();
  });

  it('starts over when new blobs come after a failure, and fails without a transport', async () => {
    const q = new PhotoUploadQueue(noWait);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    q.enqueue('tab', [blob(4)]);
    await vi.waitFor(() => expect(q.stateOf('tab')).toBe('failed'));
    const { t, uploaded } = transport();
    q.setTransport(t);
    q.enqueue('tab', [blob(5)]);
    await q.whenSettled('tab');
    expect(uploaded.flat().sort()).toEqual([blob(4).id, blob(5).id].sort());
    warn.mockRestore();
  });

  it('splits batches by count and bytes', () => {
    const many = Array.from({ length: 130 }, (_, i) => blob(i));
    expect(batchesOf(many).map((b) => b.length)).toEqual([64, 64, 2]);
    const big = [blob(1, 20 * 1024 * 1024), blob(2, 20 * 1024 * 1024)];
    expect(batchesOf(big).map((b) => b.length)).toEqual([1, 1]);
    expect(batchesOf([])).toEqual([]);
  });
});

// A Duplicate's blobs (docs/specs/031-photo/photo-store.md "Copies, duplicates and links"): adopted from the
// source tab before the copy's first save, which waits for them as for an upload.
describe('adopting a duplicated tab\u2019s blobs', () => {
  it('adopts from the source tab, holds the save until done, then uploads nothing it adopted', async () => {
    const q = new PhotoUploadQueue(noWait);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const adopted: [string, string, string[]][] = [];
    const { t } = transport({
      adopt: vi.fn(async (tab: string, from: string, ids: readonly string[]) => {
        await gate;
        adopted.push([tab, from, [...ids]]);
      }),
    });
    q.setTransport(t);
    q.adopt('copy', 'src', [blob(1).id, blob(2).id]);
    expect(q.pending('copy')).toBe(true);
    let saved = false;
    const save = q.whenSettled('copy').then(() => (saved = true));
    await Promise.resolve();
    expect(saved).toBe(false);
    release();
    await save;
    expect(adopted).toEqual([['copy', 'src', [blob(1).id, blob(2).id]]]);
    expect(q.pending('copy')).toBe(false);
    expect(t.upload).not.toHaveBeenCalled();
    q.adopt('copy', 'src', []);
    expect(q.pending('copy')).toBe(false);
  });

  it('retries an adoption that fails, as an upload is retried', async () => {
    const q = new PhotoUploadQueue(noWait);
    let fails = 2;
    const { t } = transport({
      adopt: vi.fn(async () => {
        if (fails-- > 0) throw new Error('offline');
      }),
    });
    q.setTransport(t);
    q.adopt('copy', 'src', [blob(5).id]);
    await q.whenSettled('copy');
    expect(t.adopt).toHaveBeenCalledTimes(3);
    expect(q.stateOf('copy')).toBe('idle');
  });
});
