import { describe, expect, it } from 'vitest';
import { createAddressing } from '../addressing';
import { VerbRefusal } from '../define';
import { createFind, type FileSummary } from '../find';
import type { FolderNode } from '../folders';
import { contextOf, DOC_A, DOC_B, fakeApi, TEST_PRODUCT } from '../testing/product';
import { createArchiveVerbs } from './archive';

// `<noun> archive` and `<noun> unarchive` (docs/specs/015-api/cli.md "Commands"), over the test product.

const { readLibraries, searchFiles, listAllFiles } = createFind<
  FileSummary & { ownerId?: string },
  FolderNode,
  'sketches'
>(TEST_PRODUCT);
const { resolveFile } = createAddressing({ product: TEST_PRODUCT, listAllFiles });
const { archive, unarchive } = createArchiveVerbs({
  product: TEST_PRODUCT,
  arg: 'doc',
  resolveFile,
  searchFiles,
  readLibraries,
});

const ARCHIVED = '/sketches?team=all&limit=200&archived=1';
const archived = {
  sketches: [
    { id: DOC_A, name: 'Old plan', savedAt: 5, teamId: null },
    { id: DOC_B, name: 'Older plan', savedAt: 3, teamId: null },
  ],
};
const libraries = {
  '/sketches': { sketches: [] },
  '/folders': { folders: [{ id: 'f0000001-games', name: 'Games', parentId: null }] },
  '/teams': { teams: [{ id: 't1', name: 'Crew' }] },
  '/teams/t1/library': {
    sketches: [],
    folders: [{ id: 'f0000002-crew', name: 'Shared', parentId: null }],
  },
};

// Each POST to a door, with its body.
function posts() {
  const sent: { path: string; body: unknown }[] = [];
  const answer = async (request: Request) => {
    const text = await request.text();
    sent.push({ path: new URL(request.url).pathname, body: text ? JSON.parse(text) : null });
    return Response.json({ sketch: { id: DOC_A, name: 'Old plan' } });
  };
  return { sent, answer };
}

describe('archive', () => {
  it('puts the file it names away and prints the way back', async () => {
    const { sent, answer } = posts();
    const api = fakeApi({
      [`/sketches/${DOC_A}`]: { sketch: { id: DOC_A, name: 'Old plan' } },
      [`/sketches/${DOC_A}/archive`]: answer,
    });
    const output = await archive.run!(contextOf(api), { doc: DOC_A });
    expect(sent).toEqual([{ path: `/api/sketches/${DOC_A}/archive`, body: null }]);
    expect(archive.text!(output)).toEqual([
      `- sketch aaaa1111 "Old plan" · in Archived · unarchive: acme sketch unarchive ${DOC_A}`,
    ]);
    expect(archive.quiet!(output)).toEqual([DOC_A]);
    expect(archive.behaviour).toBe('destructive');
    expect(archive.id).toBe('sketch.archive');
  });
});

describe('unarchive', () => {
  it('brings one archived in a team back to that team, and takes another to My Work when told', async () => {
    const { sent, answer } = posts();
    const api = fakeApi({
      ...libraries,
      [ARCHIVED]: { sketches: [{ ...archived.sketches[0], teamId: 't1' }] },
      [`/sketches/${DOC_A}/unarchive`]: answer,
    });
    const ctx = contextOf(api);
    expect(unarchive.text!(await unarchive.run!(ctx, { doc: 'aaaa1' }))[0]).toContain('in Crew');
    const mine = await unarchive.run!(ctx, { doc: 'aaaa1', team: 'personal' });
    expect(unarchive.text!(mine)[0]).toContain('in My Work');
    expect(sent.map((s) => s.body)).toEqual([
      { folderId: null, teamId: null },
      { folderId: null, teamId: 'personal' },
    ]);
  });

  it('moves the archived file it names to the top of its own space by default', async () => {
    const { sent, answer } = posts();
    const api = fakeApi({ [ARCHIVED]: archived, [`/sketches/${DOC_A}/unarchive`]: answer });
    const output = await unarchive.run!(contextOf(api), { doc: 'old plan' });
    expect(sent).toEqual([
      { path: `/api/sketches/${DOC_A}/unarchive`, body: { folderId: null, teamId: null } },
    ]);
    expect(unarchive.text!(output)).toEqual([
      '+ sketch aaaa1111 "Old plan" out of Archived · in My Work',
    ]);
    expect(unarchive.behaviour).toBe('write');
  });

  it('says the name of their own space, asking for it once, and takes that name and id', async () => {
    const { sent, answer } = posts();
    const api = fakeApi({
      ...libraries,
      '/teams': { ...libraries['/teams'], own: { id: 'my_user_ada', name: 'Ada’s Space' } },
      [ARCHIVED]: archived,
      [`/sketches/${DOC_A}/unarchive`]: answer,
    });
    const ctx = contextOf(api);
    const top = await unarchive.run!(ctx, { doc: 'aaaa1' });
    expect(unarchive.text!(top)[0]).toContain('in Ada’s Space');
    expect(api.calls.filter((c) => c === '/teams')).toHaveLength(1);
    for (const team of ['personal', "Ada's Space", 'my_user_ada']) {
      const named = await unarchive.run!(ctx, { doc: 'aaaa1', team });
      expect(unarchive.text!(named)[0]).toContain('in Ada’s Space');
      await unarchive.run!(ctx, { doc: 'aaaa1', team, folder: 'Games' });
    }
    const personal = { folderId: null, teamId: 'personal' };
    const games = { folderId: 'f0000001-games', teamId: null };
    expect(sent.map((s) => s.body)).toEqual([
      { folderId: null, teamId: null },
      ...[personal, games, personal, games, personal, games],
    ]);
  });

  it('brings it back though the name of their own space can’t be read', async () => {
    const { answer } = posts();
    const api = fakeApi({
      '/teams': () => Response.json({ error: 'internal' }, { status: 500 }),
      [ARCHIVED]: archived,
      [`/sketches/${DOC_A}/unarchive`]: answer,
    });
    const output = await unarchive.run!(contextOf(api), { doc: 'aaaa1' });
    expect(unarchive.text!(output)[0]).toContain('in My Work');
  });

  it('files it in a folder, a team folder with its team, or at a team’s top', async () => {
    const { sent, answer } = posts();
    const api = fakeApi({
      ...libraries,
      [ARCHIVED]: archived,
      [`/sketches/${DOC_A}/unarchive`]: answer,
    });
    const ctx = contextOf(api);
    await unarchive.run!(ctx, { doc: 'aaaa1', folder: 'games' });
    await unarchive.run!(ctx, { doc: 'aaaa1', folder: 'Shared', team: 'Crew' });
    const output = await unarchive.run!(ctx, { doc: 'aaaa1', team: 'crew' });
    expect(sent.map((s) => s.body)).toEqual([
      { folderId: 'f0000001-games', teamId: null },
      { folderId: 'f0000002-crew', teamId: 't1' },
      { folderId: null, teamId: 't1' },
    ]);
    expect(unarchive.text!(output)).toEqual([
      '+ sketch aaaa1111 "Old plan" out of Archived · in Crew',
    ]);
  });

  it('refuses a name nothing in Archived has, or one several have, listing them', async () => {
    const api = fakeApi({ [ARCHIVED]: archived });
    const missing = (await unarchive.run!(contextOf(api), { doc: 'nope' }).catch(
      (e: unknown) => e,
    )) as VerbRefusal;
    expect(missing).toBeInstanceOf(VerbRefusal);
    expect(missing).toMatchObject({
      code: 'not_found',
      message: 'nothing in Archived matches "nope"',
      hint: 'acme sketch ls --archived',
    });
    expect(missing.lines).toHaveLength(2);
    const twin = fakeApi({
      [ARCHIVED]: { sketches: [...archived.sketches, { ...archived.sketches[0], id: DOC_B }] },
    });
    await expect(unarchive.run!(contextOf(twin), { doc: 'Old plan' })).rejects.toMatchObject({
      code: 'ambiguous',
      message: '"Old plan" matches 2 sketches in Archived',
    });
  });

  it('never picks between two teams of one name, and takes either by its id', async () => {
    const api = fakeApi({
      ...libraries,
      [ARCHIVED]: archived,
      '/teams': {
        teams: [
          { id: 't1', name: 'Crew' },
          { id: 't2', name: 'crew' },
        ],
      },
      '/teams/t2/library': { folders: [], sketches: [] },
      [`/sketches/${DOC_A}/unarchive`]: {},
    });
    await expect(
      unarchive.run!(contextOf(api), { doc: 'aaaa1', team: 'Crew' }),
    ).rejects.toMatchObject({ code: 'ambiguous', lines: ['t1  "Crew"', 't2  "crew"'] });
    const out = await unarchive.run!(contextOf(api), { doc: 'aaaa1', team: 't2' });
    expect(unarchive.text!(out)[0]).toContain('in crew');
  });

  it('never says it is in no such team when the teams could not be read', async () => {
    const down = () => Response.json({ error: 'internal' }, { status: 500 });
    const api = fakeApi({ ...libraries, [ARCHIVED]: archived, '/teams': down });
    await expect(
      unarchive.run!(contextOf(api), { doc: 'aaaa1', team: 'Crew' }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('refuses a team it is not in, or a My Work folder named with a team', async () => {
    const api = fakeApi({ ...libraries, [ARCHIVED]: archived });
    await expect(
      unarchive.run!(contextOf(api), { doc: 'aaaa1', team: 'Elsewhere' }),
    ).rejects.toMatchObject({ code: 'not_found', lines: ['t1  "Crew"'] });
    await expect(
      unarchive.run!(contextOf(api), { doc: 'aaaa1', folder: 'Games', team: 'Crew' }),
    ).rejects.toMatchObject({ code: 'usage' });
  });
});
