import { describe, expect, it } from 'vitest';
import { run } from '../main';
import { fakeIo, TOKEN, type FakeIo } from '../testing/fake-io';
import { box, hostDoc, linkHost } from '../testing/link-host';

// `livediagram sync` and a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "The CLI"): with
// `in_charge` in the link file and the diagram kept there, its mirror file is only ever read.

const TOML = '/work/livediagram.toml';
const MIRROR = '/work/diagrams/menu.livediagram.json';
const OUTLINE = '/work/diagrams/menu.md';
const INDEX = '/work/diagrams/INDEX.md';
const link = (more = '') => `[covers]\nfolder = "games"\n[mirror]\nlevel = "files"\n${more}`;
const file = (io: FakeIo, path: string) => io.fileMap.get(path)?.data;

async function sync(io: FakeIo, ...args: string[]) {
  const before = io.out().length;
  const code = await run(['sync', ...args], io);
  return { code, out: io.out().slice(before) };
}

// A repository already in step, then `in_charge` added to its link file.
async function synced(inCharge = true) {
  const host = linkHost(
    [hostDoc('d-menu', 'Menu', { folderId: 'games' })],
    [{ id: 'games', name: 'Minigames', parentId: null, teamId: null }],
  );
  const io = fakeIo({
    env: { LIVEDIAGRAM_TOKEN: TOKEN },
    routes: [host.route],
    files: { [TOML]: link() },
  });
  await sync(io);
  if (inCharge) io.fileMap.set(TOML, { data: link('in_charge = true\n'), mode: 0o644 });
  return { host, io, doc: host.doc('d-menu') };
}

const byHand = (io: FakeIo) =>
  io.fileMap.set(MIRROR, {
    data: file(io, MIRROR)!.replace('"label":"Menu box"', '"label":"Edited in git"'),
    mode: 0o644,
  });

describe('sync, a diagram this repository is in charge of', () => {
  it('leaves its file as it is while livediagram shows an edit still in review', async () => {
    const { io, host, doc } = await synced();
    doc.github = { state: 'review' };
    host.edit('d-menu', 0, [box('b1', 'In review')]);
    doc.name = 'Renamed there';
    const before = file(io, MIRROR);
    expect(await sync(io)).toEqual({ code: 0, out: '1 kept in GitHub\n' });
    expect(file(io, MIRROR)).toBe(before);
    expect(file(io, INDEX)).not.toContain('Renamed there');
    // Nor does --relocate move it to the new name.
    await sync(io, '--relocate');
    expect(file(io, MIRROR)).toBe(before);
  });

  it('follows a change made to the file by hand, in its outline and INDEX.md, refusing nothing', async () => {
    const { io, doc } = await synced();
    doc.github = { state: 'locked' };
    byHand(io);
    const before = file(io, MIRROR);
    expect(before).toContain('Edited in git');
    expect((await sync(io)).code).toBe(0);
    expect(file(io, MIRROR)).toBe(before);
    expect(file(io, OUTLINE)).toContain('Edited in git');
    expect(file(io, INDEX)).toContain('Menu');
  });

  it('takes a tab added to the file by hand, which has no sync record yet', async () => {
    const { io, doc } = await synced();
    doc.github = { state: 'locked' };
    const held = JSON.parse(file(io, MIRROR)!) as {
      document: { tabs: { id: string; name: string }[] };
    };
    held.document.tabs.push({ ...held.document.tabs[0]!, id: 't-added', name: 'Added by hand' });
    io.fileMap.set(MIRROR, { data: `${JSON.stringify(held, null, 2)}\n`, mode: 0o644 });
    const before = file(io, MIRROR);
    expect((await sync(io)).code).toBe(0);
    expect(file(io, MIRROR)).toBe(before);
    expect(file(io, OUTLINE)).toContain('Added by hand');
    expect(file(io, INDEX)).toContain('Added by hand');
  });

  it('writes a missing outline again, and nothing at all on a dry run', async () => {
    const { io, doc } = await synced();
    doc.github = { state: 'locked' };
    io.fileMap.delete(OUTLINE);
    expect((await sync(io, '--dry-run')).out).toBe('1 kept in GitHub\ndry run: nothing written\n');
    expect(file(io, OUTLINE)).toBeUndefined();
    await sync(io);
    expect(file(io, OUTLINE)).toContain('Menu box');
  });

  it('writes no file for one that has none on this branch', async () => {
    const { io, doc } = await synced();
    doc.github = { state: 'locked' };
    io.fileMap.delete(MIRROR);
    expect((await sync(io)).out).toBe('1 kept in GitHub\n');
    expect(file(io, MIRROR)).toBeUndefined();
  });

  it('keeps the file of one in the Trash, and says so', async () => {
    const { io, doc } = await synced();
    doc.state = 'trashed';
    const { code, out } = await sync(io);
    expect(code).toBe(0);
    expect(out).toContain('? diagrams/menu.livediagram.json: in the Trash in livediagram; kept');
    expect(file(io, MIRROR)).toContain('Menu box');
  });

  it('is `kept` in link status', async () => {
    const { io, doc } = await synced();
    doc.github = { state: 'editing' };
    const before = io.out().length;
    await run(['link', 'status'], io);
    expect(io.out().slice(before)).toContain('kept');
  });
});

describe('sync, as before', () => {
  it('with in_charge but the diagram not kept: written as ever', async () => {
    const { io, host } = await synced();
    host.edit('d-menu', 0, [box('b1', 'Newer')]);
    expect((await sync(io)).out).toContain('1 written');
    expect(file(io, MIRROR)).toContain('Newer');
  });

  it('without in_charge: a diagram another repository keeps is still mirrored, and a hand edit still refused', async () => {
    const { io, host, doc } = await synced(false);
    doc.github = { state: 'locked' };
    host.edit('d-menu', 0, [box('b1', 'Newer')]);
    expect((await sync(io)).out).toContain('1 written');
    expect(file(io, MIRROR)).toContain('Newer');
    io.fileMap.set(MIRROR, {
      data: file(io, MIRROR)!.replace('Newer', 'By hand'),
      mode: 0o644,
    });
    expect((await sync(io)).out).toContain('changed here; send it: livediagram push');
  });

  it('without in_charge: one in the Trash still loses its file', async () => {
    const { io, doc } = await synced(false);
    doc.state = 'trashed';
    await sync(io);
    expect(file(io, MIRROR)).toBeUndefined();
  });
});
