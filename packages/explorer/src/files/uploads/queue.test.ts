import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FILE_BYTES_MAX, type FileSummary, type FileUploaded } from '@liveworkspace/files';
import { FileRefused, type UploadAsk } from '@liveworkspace/files/client';
import type { Item } from '@liveworkspace/index-client';
import {
  createUploadQueue,
  groupOfType,
  refusedAs,
  UPLOAD_WHY,
  type DescribeFile,
  type UploadPlace,
} from './queue';
import { lineOfUpload, progressLine, summaryOfUploads } from './words';

const MB = 1024 * 1024;
const SITE: UploadPlace = { teamId: 't1', folderId: 'f1', name: 'Site Photos' };
const file = (name: string, size = 10) => {
  const made = new File(['x'], name);
  Object.defineProperty(made, 'size', { value: size });
  return made;
};
type Sent = {
  ask: UploadAsk;
  done: (title?: string, renamed?: boolean) => void;
  fail: (e: unknown) => void;
};

let sent: Sent[];
const describeFile = vi.fn<DescribeFile>();
const keep = vi.fn<(id: string, thumb: Blob | null, meta: object) => Promise<FileSummary>>();
const onAdded = vi.fn();
const onDescribed = vi.fn();
const make = () =>
  createUploadQueue({
    describe: describeFile,
    onAdded,
    onDescribed,
    client: {
      describe: keep,
      upload: (ask) =>
        new Promise<FileUploaded>((resolve, reject) => {
          ask.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
          sent.push({
            ask,
            done: (title = ask.name, renamed = false) =>
              resolve({ item: { id: ask.id, title } as Item, renamed }),
            fail: reject,
          });
        }),
    },
  });
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  sent = [];
  vi.clearAllMocks();
  describeFile.mockResolvedValue({ meta: {}, thumb: null });
  keep.mockResolvedValue({ size: 1, group: 'image', thumb: 5 });
  URL.createObjectURL = vi.fn(() => 'blob:1');
  URL.revokeObjectURL = vi.fn();
});

describe('the upload queue', () => {
  it('sends three at once and the rest as they finish, each to its place', async () => {
    const q = make();
    q.add(
      ['a', 'b', 'c', 'd', 'e'].map((n) => file(`${n}.jpg`)),
      SITE,
    );
    expect(q.snapshot().rows.map((r) => r.state)).toEqual([
      'sending',
      'sending',
      'sending',
      'waiting',
      'waiting',
    ]);
    expect(sent[0]!.ask).toMatchObject({ name: 'a.jpg', teamId: 't1', folderId: 'f1' });
    sent[0]!.done();
    await settle();
    expect(q.snapshot().rows.map((r) => r.state)).toEqual([
      'done',
      'sending',
      'sending',
      'sending',
      'waiting',
    ]);
    expect(onAdded).toHaveBeenCalledWith({ id: sent[0]!.ask.id, title: 'a.jpg' });
  });

  it('says one a little too large is over, not the size it may be', () => {
    const q = make();
    q.add([file('Near.mov', FILE_BYTES_MAX + 1)], SITE);
    expect(q.snapshot().rows[0]).toMatchObject({
      state: 'too_large',
      why: 'Just over 50 MB. Files can be up to 50 MB.',
    });
  });

  it('refuses one too large before sending it', () => {
    const q = make();
    q.add([file('Drone.mov', 212 * MB), file('At the cap.mov', FILE_BYTES_MAX)], SITE);
    expect(sent).toHaveLength(1);
    expect(q.snapshot().rows[0]).toMatchObject({
      state: 'too_large',
      why: '212 MB. Files can be up to 50 MB.',
      retry: false,
    });
  });

  it('knows an image, a film, a sound and a PDF by what the browser calls them', () => {
    expect(
      ['image/png', 'video/mp4', 'audio/mp4', 'application/pdf', 'text/plain', ''].map(groupOfType),
    ).toEqual(['image', 'video', 'audio', 'pdf', 'other', 'other']);
  });

  it('tries again under the same id', async () => {
    const q = make();
    q.add([file('a.jpg')], SITE);
    sent[0]!.fail(new FileRefused(0, 'offline'));
    await settle();
    const [row] = q.snapshot().rows;
    expect(row).toMatchObject({ state: 'failed', why: UPLOAD_WHY.dropped, retry: true });
    expect(q.snapshot().active).toBe(false);
    q.retry(row!.id);
    expect(sent[1]!.ask.id).toBe(sent[0]!.ask.id);
    q.retry(row!.id);
    expect(sent).toHaveLength(2);
  });

  it('stops one on its way, and starts the next', async () => {
    const q = make();
    q.add(
      ['a', 'b', 'c', 'd'].map((n) => file(n)),
      SITE,
    );
    q.stop(q.snapshot().rows[0]!.id);
    expect(sent[0]!.ask.signal!.aborted).toBe(true);
    await settle();
    expect(q.snapshot().rows.map((r) => r.name)).toEqual(['b', 'c', 'd']);
    expect(sent).toHaveLength(4);
    sent[1]!.done();
    await settle();
    // One that is done is not stopped.
    q.stop(q.snapshot().rows[0]!.id);
    expect(q.snapshot().rows).toHaveLength(3);
  });

  it('keeps a renamed file’s own name, and draws and sends its picture', async () => {
    const thumb = new Blob(['p']);
    describeFile.mockResolvedValue({ meta: { pages: 3 }, thumb });
    const q = make();
    q.add([file('a.pdf')], SITE);
    await settle();
    expect(q.snapshot().rows[0]!.picture).toBe('blob:1');
    sent[0]!.done('a (1).pdf', true);
    await settle();
    expect(q.snapshot().rows[0]).toMatchObject({ name: 'a (1).pdf', renamed: true });
    expect(keep).toHaveBeenCalledWith(sent[0]!.ask.id, thumb, { pages: 3 });
    expect(onDescribed).toHaveBeenCalledWith(expect.objectContaining({ title: 'a (1).pdf' }), {
      size: 1,
      group: 'image',
      thumb: 5,
    });
    q.clear();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    expect(q.snapshot()).toEqual({ rows: [], active: false });
  });

  it('adds a file whose picture could not be drawn or kept', async () => {
    describeFile.mockRejectedValueOnce(new Error('no'));
    keep.mockRejectedValue(new Error('no'));
    const q = make();
    q.add([file('a'), file('b')], SITE);
    sent[0]!.done();
    sent[1]!.done();
    await settle();
    expect(q.snapshot().rows.map((r) => r.state)).toEqual(['done', 'done']);
    expect(onDescribed).not.toHaveBeenCalled();
  });

  it('adds to a list still going, and starts again once it has settled', async () => {
    const q = make();
    const heard = vi.fn();
    const off = q.subscribe(heard);
    q.add([file('a')], SITE);
    q.add([file('b')], SITE);
    q.add([], SITE);
    expect(q.snapshot().rows).toHaveLength(2);
    sent.forEach((s) => s.done());
    await settle();
    q.add([file('c')], SITE);
    expect(q.snapshot().rows.map((r) => r.name)).toEqual(['c']);
    off();
    heard.mockClear();
    q.clear();
    expect(heard).not.toHaveBeenCalled();
    await settle();
  });

  it('counts only what has gone', () => {
    const q = make();
    q.add([file('a', 100)], SITE);
    sent[0]!.ask.onProgress!(130);
    expect(q.snapshot().rows[0]!.sent).toBe(100);
  });
});

describe('a refusal', () => {
  it.each([
    [
      new FileRefused(413, 'file_too_large', { limit: 25 * MB }),
      { state: 'too_large', why: '38 MB. Files can be up to 25 MB.', retry: false },
    ],
    [
      new FileRefused(403, 'gallery_full', { owner: 't:1' }),
      { state: 'full', why: '38 MB. No room left.', retry: false, owner: 't:1' },
    ],
    [new FileRefused(403, 'gallery_full'), { state: 'full', owner: null }],
    [
      new FileRefused(403, 'account_required'),
      { state: 'failed', why: UPLOAD_WHY.signIn, retry: false },
    ],
    [new FileRefused(404, 'folder_not_found'), { why: UPLOAD_WHY.noFolder, retry: false }],
    [new FileRefused(403, 'not_team_member'), { why: UPLOAD_WHY.notIn, retry: false }],
    [new FileRefused(400, 'upload_incomplete'), { why: UPLOAD_WHY.dropped, retry: true }],
    [new FileRefused(503, 'files_unavailable'), { why: UPLOAD_WHY.failed, retry: true }],
    [new Error('odd'), { why: UPLOAD_WHY.failed, retry: true }],
  ])('%s is said plainly', (error, as) => {
    expect(refusedAs(error, 38 * MB)).toMatchObject(as);
  });
});

describe('the panel’s words', () => {
  const rows = (...states: [string, string?][]) =>
    states.map(([state, name = 'Site Photos'], i) => ({
      id: String(i),
      name: 'n',
      size: 10,
      place: { teamId: null, folderId: name, name },
      state,
      sent: 5,
      renamed: false,
      why: 'why',
      retry: false,
      picture: null,
      owner: null,
      item: null,
    })) as never;
  it.each([
    [
      true,
      rows(['done'], ['sending'], ['waiting'], ['too_large']),
      'Uploading 3 Files',
      'To Site Photos · 1 of 3 done',
      'going',
      66,
    ],
    [false, rows(['done']), '1 File Added', 'To Site Photos', 'ok', null],
    [
      false,
      rows(['done'], ['done', 'Quotes']),
      '2 Files Added',
      'To Site Photos and 1 more',
      'ok',
      null,
    ],
    [false, rows(['done'], ['failed']), '1 Added, 1 Failed', 'To Site Photos', 'bad', null],
    [false, rows(['done'], ['too_large']), '1 Added, 1 Too Large', 'To Site Photos', 'bad', null],
    [
      false,
      rows(['done'], ['full'], ['full']),
      '1 Added, 2 Not Added',
      'To Site Photos',
      'bad',
      null,
    ],
    [false, rows(['failed'], ['too_large']), '2 Files Not Added', 'To Site Photos', 'bad', null],
    [false, rows(['too_large']), '1 File Too Large', 'To Site Photos', 'bad', null],
  ])('active %s: %#', (active, list, title, sub, tone, percent) => {
    expect(summaryOfUploads({ rows: list, active })).toEqual({ title, sub, tone, percent });
  });
  it('counts nothing of an empty file', () => {
    const [row] = rows(['sending']) as unknown as [object];
    expect(
      summaryOfUploads({ rows: [{ ...row, size: 0, sent: 0 }] as never, active: true }).percent,
    ).toBe(0);
  });
  it('says how much of a file has gone in the whole’s own unit', () => {
    expect(progressLine(24 * MB, 38 * MB)).toBe('24 of 38 MB');
    expect(progressLine(0.6 * MB, 3.4 * MB)).toBe('0.6 of 3.4 MB');
    expect(progressLine(0, 900)).toBe('0 of 900 bytes');
    expect(progressLine(0, 0)).toBe('0 of 0 bytes');
  });
  it('says a row’s line', () => {
    const line = (state: string, more = {}) =>
      lineOfUpload({ ...(rows([state]) as unknown as object[])[0], ...more } as never);
    expect(line('waiting')).toBe('Waiting');
    expect(line('sending')).toBe('5 of 10 bytes');
    expect(line('done')).toBe('10 bytes');
    expect(line('done', { renamed: true })).toBe('Renamed, as that name was taken');
    expect(line('failed')).toBe('why');
    expect(line('failed', { why: null })).toBe('');
  });
});
