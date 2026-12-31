import { parseLinkFile } from '@livediagram/repository-link';
import { describe, expect, it } from 'vitest';
import { fakeIo } from '../testing/fake-io';
import { hostDoc, linkContext, linkHost, type LinkHost } from '../testing/link-host';
import { isCovered, readCoverage } from './coverage';

// Coverage (docs/specs/027-repositories/blueprints/repository-link.md "Coverage"): the covered folder's subtree in
// the personal or a team library, the listed documents wherever they are, and each one's folder path.

const linkOf = (covers: string) => parseLinkFile(`[covers]\n${covers}\n`, '/repo/livediagram.toml');

const folders = [
  { id: 'games', name: 'Minigames', parentId: null, teamId: null },
  { id: 'screens', name: 'Screens', parentId: 'games', teamId: null },
  { id: 'other', name: 'Other', parentId: null, teamId: null },
  { id: 'arch', name: 'Architecture', parentId: null, teamId: 'team-1' },
  { id: 'arch-sub', name: 'Sub folder', parentId: 'arch', teamId: 'team-1' },
];
const docs = [
  hostDoc('d-home', 'Home', { folderId: 'screens' }),
  hostDoc('d-top', 'Top', { folderId: 'games' }),
  hostDoc('d-other', 'Elsewhere', { folderId: 'other' }),
  hostDoc('d-root', 'At root'),
  hostDoc('d-team', 'Platform', { folderId: 'arch-sub', teamId: 'team-1' }),
  hostDoc('d-gone', 'Trashed', { folderId: 'games', state: 'trashed' }),
];

function setup(covers: string, logs: string[] = [], own: LinkHost['own'] = null) {
  const host = linkHost(docs, folders, [{ id: 'team-1', name: 'Platform team' }]);
  host.own = own;
  const io = fakeIo({ routes: [host.route] });
  return {
    io,
    asked: host.asked,
    run: () =>
      readCoverage(
        linkContext(io, (l) => logs.push(l)),
        linkOf(covers),
      ),
  };
}

describe('readCoverage', () => {
  it('covers the folder’s subtree with each document’s folder path', async () => {
    const logs: string[] = [];
    const coverage = await setup('folder = "games"', logs).run();
    expect(coverage.folder).toEqual({ id: 'games', found: true });
    expect(coverage.documents).toEqual([
      {
        id: 'd-home',
        name: 'Home',
        folderPath: ['screens'],
        indexFolder: 'My Work/Minigames/Screens',
        library: 'personal',
        savedAt: docs[0]!.savedAt,
      },
      expect.objectContaining({
        id: 'd-top',
        folderPath: [],
        indexFolder: 'My Work/Minigames',
      }),
    ]);
    expect(logs).toEqual(['coverage 2 covered folder found']);
  });

  it('names their own space in INDEX.md by its name, asking for the teams once', async () => {
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    const { run, asked } = setup('folder = "games"\ndocuments = ["d-root"]', [], own);
    const { documents } = await run();
    expect(documents.map((d) => [d.id, d.indexFolder, d.library])).toEqual([
      ['d-home', 'Ada’s Space/Minigames/Screens', 'personal'],
      ['d-top', 'Ada’s Space/Minigames', 'personal'],
      ['d-root', 'Ada’s Space', 'personal'],
    ]);
    expect(asked.filter((a) => a.endsWith(' /teams'))).toHaveLength(1);
  });

  it('finds a team folder, and covers listed documents anywhere, once', async () => {
    const coverage = await setup(
      'folder = "arch"\ndocuments = ["d-team", "d-root", "d-shared"]',
    ).run();
    expect(coverage.documents.map((d) => [d.id, d.folderPath, d.indexFolder, d.library])).toEqual([
      ['d-team', ['sub-folder'], 'Platform team/Architecture/Sub folder', 'Platform team'],
      ['d-root', [], 'My Work', 'personal'],
      ['d-shared', [], 'Shared with me', 'Shared with me'],
    ]);
    expect(coverage.documents[2]!.name).toBeNull();
    expect(isCovered(coverage, 'd-root')).toBe(true);
    expect(isCovered(coverage, 'd-other')).toBe(false);
  });

  it('says once when the covered folder is not readable, and judges nothing outside then (RL6)', async () => {
    const logs: string[] = [];
    const { io, run } = setup('folder = "missing"\ndocuments = ["d-root"]', logs);
    const coverage = await run();
    expect(coverage.folder).toEqual({ id: 'missing', found: false });
    expect(io.err()).toBe('folder missing is not readable by this account\n');
    expect(logs).toEqual(['coverage 1 covered folder unreadable']);
    expect(isCovered(coverage, 'd-root')).toBe(true);
    expect(isCovered(coverage, 'd-other')).toBeNull();
  });

  it('covers only listed documents when the link names no folder', async () => {
    const logs: string[] = [];
    const coverage = await setup('documents = ["d-top"]', logs).run();
    expect(coverage.folder).toBeNull();
    expect(coverage.documents.map((d) => d.id)).toEqual(['d-top']);
    expect(logs).toEqual(['coverage 1 covered folder -']);
  });
});
