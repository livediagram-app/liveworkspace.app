// Whose gallery a picture is in, for agents (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work
// Tracker 2141).
import { describe, expect, it } from 'vitest';
import { fakeApi } from '../testing/product';
import { galleryQuery, galleryToDeleteFrom, readGalleries, uploadedTo } from './spaces';

const picture = (id: string) => ({
  id,
  contentType: 'image/png',
  byteSize: 1,
  width: 1,
  height: 1,
  createdAt: 1,
});
const answering = (answers: Record<string, unknown>) =>
  fakeApi({
    '/images': (request: Request) => {
      const answer = answers[new URL(request.url).search];
      return answer
        ? Response.json(answer)
        : Response.json({ error: 'not_found' }, { status: 404 });
    },
  });

describe('the galleries a file can use', () => {
  it('are its space’s and the person’s own, the space’s alone, or their own alone', async () => {
    const api = answering({
      '': { images: [picture('mine')] },
      '?d=doc': {
        images: [picture('mine')],
        team: { id: 't1', name: 'Projects', images: [picture('ours')] },
      },
      '?d=own': {},
      '?team=t1': { images: [picture('ours')], space: { id: 't1', name: '', admin: true } },
      '?d=bare': { team: { id: 't2' } },
    });
    const names = async (of: Parameters<typeof readGalleries>[1]) =>
      (await readGalleries(api, of)).map((g) => [g.name, g.teamId, g.images.map((i) => i.id)]);
    expect(await names({ file: 'doc' })).toEqual([
      ['Projects', 't1', ['ours']],
      ['My Work', null, ['mine']],
    ]);
    expect(await names({})).toEqual([['My Work', null, ['mine']]]);
    expect(await names({ file: 'own' })).toEqual([['My Work', null, []]]);
    expect(await names({ teamId: 't1' })).toEqual([['the space', 't1', ['ours']]]);
    expect((await names({ file: 'bare' }))[0]).toEqual(['the space', 't2', []]);
  });

  it('call their own by its name, when the api gives it', async () => {
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    const api = answering({
      '': { images: [], own },
      '?d=doc': { images: [], own, team: { id: 't1', name: 'Projects' } },
    });
    expect((await readGalleries(api)).map((g) => [g.name, g.teamId])).toEqual([
      ['Ada’s Space', null],
    ]);
    expect((await readGalleries(api, { file: 'doc' })).map((g) => g.name)).toEqual([
      'Projects',
      'Ada’s Space',
    ]);
  });

  it('are refused in words for a space the person is not in, and pass any other failure on', async () => {
    const api = answering({});
    await expect(readGalleries(api, { teamId: 't9' })).rejects.toMatchObject({
      code: 'space_not_found',
      message: expect.stringContaining('not in it'),
    });
    await expect(readGalleries(api, { file: 'doc' })).rejects.toMatchObject({ status: 404 });
  });

  it('name themselves by the space before the file', () => {
    expect(galleryQuery({ file: 'a b', teamId: 't/1' })).toBe('?team=t%2F1');
    expect(galleryQuery({ file: 'a b' })).toBe('?d=a%20b');
    expect(galleryQuery({})).toBe('');
  });
});

describe('the gallery a delete works on', () => {
  const api = (admin: boolean) =>
    answering({
      '': { images: [] },
      '?d=doc': { team: { id: 't1', name: 'Projects' } },
      '?d=own': { images: [] },
      '?team=t1': { images: [picture('ours')], space: { id: 't1', name: 'Projects', admin } },
    });
  it('is a file’s space’s for its admin, and the person’s own for a file of theirs', async () => {
    expect(await galleryToDeleteFrom(api(true), { file: 'doc' })).toMatchObject({ teamId: 't1' });
    expect(await galleryToDeleteFrom(api(true), { file: 'own' })).toMatchObject({ teamId: null });
    expect(await galleryToDeleteFrom(api(true), {})).toMatchObject({ teamId: null });
  });
  it('is refused to a member who is not an admin, naming the space', async () => {
    await expect(galleryToDeleteFrom(api(false), { file: 'doc' })).rejects.toMatchObject({
      status: 403,
      code: 'admin_only',
      message: expect.stringContaining('Projects'),
    });
  });
});

describe('where an upload went', () => {
  it('is the space, the one somebody shared, or the person’s own by its name', () => {
    expect(uploadedTo({ team: { id: 't1', name: 'Projects' } })).toEqual({
      gallery: 'Projects',
      teamId: 't1',
    });
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    // Somebody else's: never by the uploader's own name.
    expect(uploadedTo({ shared: true, own })).toEqual({ gallery: 'the space the file is in' });
    expect(uploadedTo({ own })).toEqual({ gallery: 'Ada’s Space' });
    expect(uploadedTo({ own: { ...own, name: '' } })).toEqual({ gallery: 'My Work' });
    expect(uploadedTo({})).toEqual({ gallery: 'My Work' });
  });
});
