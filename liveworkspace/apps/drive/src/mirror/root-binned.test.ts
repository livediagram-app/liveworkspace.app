// The root folder in Drive's bin (liveworkspace/docs/specs/005-drive/drive.md "Folders"): Drive bins its files with it,
// and may say so of them before it says so of the root. Nothing of the person's goes to the Trash for it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { harness, ORIGIN, PERSON, type Harness } from '../test-support';

let h: Harness;
let folder: { id: string };
let loose: { id: string };
let inside: { id: string };

const rootFile = () => h.files().find((f) => f.appProperties.lwRoot === ORIGIN && !f.trashed);
const trashedAt = (item: { id: string }) => h.index.items.get(item.id)?.trashedAt;
const rootReads = (id: string) =>
  h.google.requests.filter((r) => r.method === 'GET' && r.path === `/drive/v3/files/${id}`).length;

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  h = harness();
  folder = h.index.addFolder('Work');
  loose = h.index.addItem({ name: 'Loose' });
  inside = h.index.addItem({ name: 'Inside', folderId: folder.id });
  expect(await h.connect()).toEqual({ outcome: 'connected' });
  await h.runDue();
  h.index.writes = [];
  h.clock.advance(60_000);
});

afterEach(() => vi.restoreAllMocks());

function expectAllBack(binnedRoot: string) {
  expect(h.index.writes).toEqual([]);
  expect(trashedAt(loose)).toBeNull();
  expect(trashedAt(inside)).toBeNull();
  expect(h.index.folders.has(folder.id)).toBe(true);
  const root = rootFile()!;
  expect(root.id).not.toBe(binnedRoot);
  expect(h.fileOf(loose.id)).toMatchObject({ trashed: false, parents: [root.id] });
  expect(h.folderFileOf(folder.id)).toMatchObject({ trashed: false, parents: [root.id] });
  expect(h.fileOf(inside.id)).toMatchObject({ trashed: false });
}

describe('the root folder in the bin', () => {
  it('takes nothing away when Drive reports its files first, and none once it reports the root', async () => {
    const root = rootFile()!.id;
    const reportRoot = h.google.userTrashFolderReportedLast(root);
    await h.pass();
    await h.pass();
    expectAllBack(root);
    reportRoot();
    await h.pass();
    await h.pass();
    expectAllBack(root);
  });

  it('applies nothing while Drive gives no answer about the root, and tries again', async () => {
    const file = h.fileOf(loose.id)!.id;
    const root = rootFile()!.id;
    h.google.userTrash(file);
    h.google.fail({ status: 500, times: 9, match: (r) => r.path === `/drive/v3/files/${root}` });
    h.alarm.at = null;
    await h.mirror.alarm();
    expect(h.index.writes).toEqual([]);
    expect(h.mirror.connectionSummary(PERSON, true)).toMatchObject({ status: 'error' });
    expect(h.alarm.at).not.toBeNull();
    h.google.clearFailures();
    await h.pass();
    expect(trashedAt(loose)).not.toBeNull();
    expect(trashedAt(inside)).toBeNull();
  });

  it('reads the root once for a pass, however many files were binned, and never for a rename', async () => {
    const root = rootFile()!.id;
    h.google.userRename(h.fileOf(loose.id)!.id, 'Renamed.livediagram');
    await h.pass();
    expect(rootReads(root)).toBe(0);
    h.google.userTrash(h.fileOf(loose.id)!.id);
    h.google.userTrash(h.fileOf(inside.id)!.id);
    await h.pass();
    expect(trashedAt(loose)).not.toBeNull();
    expect(trashedAt(inside)).not.toBeNull();
    expect(rootReads(root)).toBe(1);
  });

  it('never purges an item in the Trash because the root was deleted for good', async () => {
    h.index.edit(loose.id, { trashedAt: h.clock.now() });
    await h.pass();
    h.index.writes = [];
    const root = rootFile()!.id;
    const file = h.fileOf(loose.id)!.id;
    // The root in the bin, and its binned file emptied out of it first.
    h.google.userTrashFolderReportedLast(root);
    h.google.userDeleteForever(file);
    await h.pass();
    await h.pass();
    expect(h.index.items.has(loose.id)).toBe(true);
    expect(h.index.writes).toEqual([]);
  });

  it('finds a root that was in the bin already, from a file it has to take back out', async () => {
    const root = rootFile()!.id;
    // Read and recorded before anything looked at the root: every row binned, every item live.
    h.google.userTrashFolderReportedLast(root);
    for (const row of h.store.rows()) h.store.putRow({ ...row, trashed: true });
    h.store.updateConnection({ pageToken: h.google.pageTokenNow() });
    await h.pass();
    await h.pass();
    expectAllBack(root);
  });

  it('finds it when Drive no longer takes the page token', async () => {
    const root = rootFile()!.id;
    h.google.userTrashFolderReportedLast(root);
    h.store.updateConnection({ pageToken: '999999' });
    await h.pass();
    await h.pass();
    expectAllBack(root);
  });
});
