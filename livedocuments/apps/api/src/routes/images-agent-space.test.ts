// An assistant and a space's gallery (liveworkspace/docs/specs/021-mcp/mcp.md "Whose gallery a picture is in", Work Tracker
// 2141): the MCP's and the CLI's own code calling this api as an API token, over the real media service, by a member of
// the space, its admin and someone outside it.
import { addImage } from '@liveworkspace/agent-verbs/images/upload';
import { removeFromGallery } from '@liveworkspace/agent-verbs/images/remove';
import { readGalleries } from '@liveworkspace/agent-verbs/images/spaces';
import { createApiClient } from '@liveworkspace/api-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMediaOwnersForTests } from '../media';
import { mediaServiceFor } from '../test-media-service';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { makeTestRouteContext } from './test-route-context';

const { resolveDocumentGrant } = vi.hoisted(() => ({ resolveDocumentGrant: vi.fn() }));
vi.mock('./document-grant', () => ({ resolveDocumentGrant }));

import { handleImages } from './images';

const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const OPTIONS = { source: 'mcp', words: { list: 'list_images', remove: 'delete_image' } } as const;

let db: SqliteD1;
beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  db = sqliteD1();
  mediaServiceFor(db.env);
  clearMediaOwnersForTests();
  resolveDocumentGrant.mockReset();
  // One file, in the space.
  resolveDocumentGrant.mockResolvedValue({ item: 'file', level: 'edit', team: 't1', tab: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const as = (owner: string, role: 'admin' | 'member' | null) =>
  createApiClient({
    baseUrl: 'https://api.test/api',
    headers: () => ({ Authorization: 'Bearer lwt_agent' }),
    fetch: async (sent) => {
      const body = sent.method === 'POST' ? await sent.arrayBuffer() : null;
      const headers = new Headers(sent.headers);
      if (body) headers.set('Content-Length', String(body.byteLength));
      const url = new URL(sent.url);
      const ctx = makeTestRouteContext(sent.method, `${url.pathname}${url.search}`, {
        owner,
        accountUserId: owner,
        teams: role ? [{ id: 't1', name: 'Projects', role }] : [],
        token: { id: 'tok', readOnly: false, name: 'Agent' },
        env: db.env,
      });
      return handleImages({
        ...ctx,
        request: new Request(sent.url, { method: sent.method, headers, ...(body ? { body } : {}) }),
      });
    },
  });
const member = () => as('user_bob', 'member');
const admin = () => as('user_ada', 'admin');
const outsider = () => as('user_cy', null);
const ids = async (api: ReturnType<typeof as>, of: Parameters<typeof readGalleries>[1]) =>
  (await readGalleries(api, of)).map((g) => [g.name, g.images.map((i) => i.id)]);

describe("an assistant and a space's gallery", () => {
  it("files a member's picture in the space of the file it is for, for all of them to use", async () => {
    const added = await addImage(member(), { data: PNG }, { ...OPTIONS, file: 'file' });
    expect(added).toMatchObject({ gallery: 'Projects', teamId: 't1' });
    expect(await ids(member(), {})).toEqual([['My Work', []]]);
    expect(await ids(admin(), { file: 'file' })).toEqual([
      ['Projects', [added.id]],
      ['My Work', []],
    ]);
    expect(await ids(member(), { teamId: 't1' })).toEqual([['Projects', [added.id]]]);
  });

  it('files one for no file in My Work, and says so', async () => {
    const added = await addImage(member(), { data: PNG }, OPTIONS);
    expect(added.gallery).toBe('My Work');
    expect(added).not.toHaveProperty('teamId');
    expect(await ids(member(), { teamId: 't1' })).toEqual([['Projects', []]]);
  });

  it('shows nobody outside the space its pictures, nor takes theirs into it', async () => {
    const ours = await addImage(member(), { data: PNG }, { ...OPTIONS, file: 'file' });
    expect(await ids(outsider(), { file: 'file' })).toEqual([['My Work', []]]);
    await expect(readGalleries(outsider(), { teamId: 't1' })).rejects.toMatchObject({
      code: 'space_not_found',
    });
    await expect(
      removeFromGallery(outsider(), [ours.id], { force: true, teamId: 't1' }),
    ).rejects.toMatchObject({ code: 'space_not_found' });
    const theirs = await addImage(outsider(), { data: PNG }, { ...OPTIONS, file: 'file' });
    expect(theirs.gallery).toBe('My Work');
    expect(theirs.id).not.toBe(ours.id);
    expect(await ids(member(), { teamId: 't1' })).toEqual([['Projects', [ours.id]]]);
  });

  it("deletes a space's picture for its admin alone", async () => {
    const { id } = await addImage(member(), { data: PNG }, { ...OPTIONS, file: 'file' });
    for (const of of [{ file: 'file' }, { teamId: 't1' }])
      await expect(removeFromGallery(member(), [id], { force: true, ...of })).rejects.toMatchObject(
        { status: 403, code: 'admin_only' },
      );
    // Without the space it is not among their own.
    expect((await removeFromGallery(member(), [id], { force: true })).results).toEqual([
      { id, outcome: 'not_found' },
    ]);
    expect(await ids(member(), { teamId: 't1' })).toEqual([['Projects', [id]]]);
    const gone = await removeFromGallery(admin(), [id], { force: false, file: 'file' });
    expect(gone.deleted).toBe(1);
    expect(await ids(member(), { teamId: 't1' })).toEqual([['Projects', []]]);
  });
});
