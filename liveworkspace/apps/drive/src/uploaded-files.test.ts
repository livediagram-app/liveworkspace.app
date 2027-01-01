// Uploaded files in a space's Google Drive sync (liveworkspace/docs/specs/005-drive/drive.md "An uploaded file"): each is
// itself in Drive, its bytes sent once and never again for a rename or a move.
import { UPLOADED_FILE } from '@liveworkspace/drive';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { KEY, PERSON, SPACE, harness, type Harness } from './test-support';
import { createUploadedFiles } from './uploaded-files';

let h: Harness;
beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
});
afterEach(() => vi.restoreAllMocks());

const upload = (name: string, text = `bytes of ${name}`, mimeType = 'application/pdf') => {
  const item = h.index.addItem({ name, app: UPLOADED_FILE });
  h.uploaded.set(item.id, { text, mimeType });
  return item;
};
const inDrive = (id: string) => {
  const row = h.store.row('item', id);
  return row ? h.google.store.files.get(row.driveFileId) : undefined;
};

describe('an uploaded file', () => {
  it('is the same file in Drive, under its own name and type', async () => {
    const pdf = upload('Contract.pdf');
    await h.connect();
    await h.runDue();
    expect(inDrive(pdf.id)).toMatchObject({
      name: 'Contract.pdf',
      mimeType: 'application/pdf',
      content: 'bytes of Contract.pdf',
      appProperties: { lwApp: UPLOADED_FILE },
    });
    expect(h.opened).toEqual([{ space: SPACE, adminId: PERSON, id: pdf.id }]);
    expect(h.store.row('item', pdf.id)).toMatchObject({ app: UPLOADED_FILE });
  });

  it('renamed or moved has only that written, and changed in Drive has its bytes put back', async () => {
    const pdf = upload('Contract.pdf');
    const folder = h.index.addFolder('Site');
    await h.connect();
    await h.runDue();
    h.clock.advance(3_600_000);
    h.index.edit(pdf.id, { name: 'Signed.pdf', folderId: folder.id });
    await h.pass();
    expect(inDrive(pdf.id)).toMatchObject({
      name: 'Signed.pdf',
      parents: [h.store.row('folder', folder.id)!.driveFileId],
    });
    expect(h.opened).toHaveLength(1);
    h.store.putRow({ ...h.store.row('item', pdf.id)!, mirroredUpdatedAt: 0 });
    h.clock.advance(3_600_000);
    await h.pass();
    expect(h.opened).toHaveLength(2);
  });

  it('in the Trash goes to Drive’s bin, and one gone meanwhile is left for the next pass', async () => {
    const gone = h.index.addItem({ name: 'Gone.pdf', app: UPLOADED_FILE });
    const pdf = upload('Contract.pdf');
    await h.connect();
    await h.runDue();
    expect(inDrive(gone.id)).toBeUndefined();
    h.index.edit(pdf.id, { trashedAt: h.clock.now() });
    await h.pass();
    expect(inDrive(pdf.id)).toMatchObject({ trashed: true });
  });

  it('opened from Drive is nothing of an app’s', async () => {
    const pdf = upload('Contract.pdf');
    await h.connect();
    await h.runDue();
    const fileId = h.store.row('item', pdf.id)!.driveFileId;
    expect(await h.mirror.open(KEY, PERSON, { fileId })).toEqual({ action: 'not_ours' });
  });
});

describe('its bytes', () => {
  const space = { id: 'team_a', adminId: 'user_ada' };
  it('are media’s, asked for as the space’s sync', async () => {
    const seen: Request[] = [];
    const env = (answer: () => Response) =>
      ({
        INDEX_KEY_DRIVE: 'drive-key',
        MEDIA: {
          fetch: async (url: string, init: RequestInit) => {
            seen.push(new Request(url, init));
            return answer();
          },
        },
      }) as unknown as Env;
    const ok = () =>
      new Response('abc', { headers: { 'content-length': '3', 'content-type': 'image/png' } });
    const file = await createUploadedFiles(env(ok)).open(space, 'f1');
    expect(file).toMatchObject({ size: 3, mimeType: 'image/png' });
    expect(await new Response(file!.stream).text()).toBe('abc');
    expect(seen[0]!.url).toBe('https://media/api/previews/files/f1/content');
    expect(Object.fromEntries(seen[0]!.headers)).toMatchObject({
      authorization: 'Bearer drive-key',
      'x-index-app': 'drive',
      'x-index-person': 'user_ada',
      'x-index-drive-team': 'team_a',
    });
    for (const status of [403, 404])
      expect(
        await createUploadedFiles(env(() => new Response('{}', { status }))).open(space, 'f1'),
      ).toBeNull();
    await expect(
      createUploadedFiles(env(() => new Response(null, { status: 503 }))).open(space, 'f1'),
    ).rejects.toThrow('503');
  });
  it('come from its address where there is no binding, and from nowhere without either', async () => {
    const urls: string[] = [];
    const local = createUploadedFiles(
      { MEDIA_URL: 'http://localhost:8792/' } as Env,
      (async (u: string) => {
        urls.push(u);
        return new Response('x');
      }) as unknown as typeof fetch,
    );
    expect(await local.open(space, 'f1')).toMatchObject({ mimeType: expect.any(String) });
    expect(urls).toEqual(['http://localhost:8792/api/previews/files/f1/content']);
    await expect(createUploadedFiles({} as Env).open(space, 'f1')).rejects.toThrow('no media');
  });
});
