import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveplanner/items';
import { clearMediaOwnersForTests } from '../media';
import type { TeamClaim } from '@liveworkspace/auth-client';
import type { Env } from '../types';
import { foreignImageField, foreignImageIds } from './scoped-images';

// docs/specs/026-plan/items.md "What a tab-scoped writer places": a scoped writer may name a picture its tab shows or
// one it uploaded; any other the plan holds a grant for is foreign. The room and the media service are stood in for.

const MEDIA_URL = 'https://media.test/api/media';
const PLAN = 'plan-1';
const ALICE = { id: 'alice', teams: null };

let granted: string[];
let shown: string[];
let owners: Map<string, string>;
const room = {
  grantedImages: vi.fn(async (_plan: string, ids: readonly string[]) =>
    ids.filter((id) => granted.includes(id)),
  ),
  imagesShownOnTab: vi.fn(async (_plan: string, ids: readonly string[], _tab: string) =>
    ids.filter((id) => shown.includes(id)),
  ),
};
const envOf = (media = true) =>
  ({
    ...(media ? { MEDIA_URL, MEDIA_KEY: 'k' } : {}),
    PLAN_ROOM: { idFromName: (n: string) => n, get: () => room },
  }) as unknown as Env;

beforeEach(() => {
  granted = [];
  shown = [];
  owners = new Map();
  room.grantedImages.mockClear();
  room.imagesShownOnTab.mockClear();
  clearMediaOwnersForTests();
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = new URL(new Request(input).url);
    const id = decodeURIComponent(url.pathname.split('/').pop()!);
    const owner = owners.get(id);
    return owner === undefined
      ? Response.json({ error: 'not_found' }, { status: 404 })
      : Response.json({
          image: { id, contentType: 'image/png', byteSize: 1, width: 1, height: 1, createdAt: 1 },
          owner,
        });
  });
});
afterEach(() => vi.unstubAllGlobals());

const card = (fields: Record<string, unknown>, id = 'c1') => ({ id, fields }) as unknown as Item;

describe('foreignImageIds', () => {
  it("keeps the tab's pictures and the writer's own uploads; the rest of the granted ones are foreign", async () => {
    granted = ['shown', 'own', 'foreign', 'gone'];
    shown = ['shown'];
    // `alice` is a guest: the service knows her by her hash, which the route works out the same way.
    const { mediaOwner } = await import('../media');
    owners.set('own', await mediaOwner('alice'));
    owners.set('foreign', 'someone-else');
    const ids = ['shown', 'own', 'foreign', 'gone', 'ungranted'];
    expect(await foreignImageIds(envOf(), PLAN, 't1', ALICE, ids)).toEqual(['foreign', 'gone']);
    expect(room.imagesShownOnTab).toHaveBeenCalledWith(
      PLAN,
      ['shown', 'own', 'foreign', 'gone'],
      't1',
    );
    // Without the service nothing is anyone's upload.
    expect(await foreignImageIds(envOf(false), PLAN, 't1', ALICE, ids)).toEqual([
      'own',
      'foreign',
      'gone',
    ]);
  });

  it('takes a picture in the writer’s own space for theirs, and none of a space they were taken out of', async () => {
    granted = ['before', 'since', 'new', 'another'];
    owners.set('before', 'user_ada');
    owners.set('since', 'team:my_user_ada');
    owners.set('new', 'team:new');
    owners.set('another', 'team:my_user_bea');
    const foreign = (teams: TeamClaim[] | null) =>
      foreignImageIds(envOf(), PLAN, 't1', { id: 'user_ada', teams }, granted);
    const own = (id: string): TeamClaim => ({ id, name: 'Ada', role: 'admin', own: true });
    expect(await foreign(null)).toEqual(['new', 'another']);
    expect(await foreign([own('my_user_ada')])).toEqual(['new', 'another']);
    expect(await foreign([own('new')])).toEqual(['since', 'another']);
  });

  it('asks nothing more when nothing asked is granted, or all of it is shown', async () => {
    expect(await foreignImageIds(envOf(), PLAN, 't1', ALICE, ['x'])).toEqual([]);
    expect(room.imagesShownOnTab).not.toHaveBeenCalled();
    granted = ['x'];
    shown = ['x'];
    expect(await foreignImageIds(envOf(), PLAN, 't1', ALICE, ['x'])).toEqual([]);
  });
});

describe('foreignImageField', () => {
  it('names the card and field of the first foreign picture, in any field shape', async () => {
    granted = ['foreign'];
    for (const [fields, field] of [
      [{ photo: 'foreign' }, 'photo'],
      [{ gallery: ['a', 'foreign'] }, 'gallery'],
      [{ attachments: [{ id: 'foreign', name: 'a.png' }] }, 'attachments'],
    ] as const) {
      expect(
        await foreignImageField(envOf(), PLAN, 't1', ALICE, [{ next: card(fields, 'c9') }]),
      ).toEqual({ id: 'c9', field });
    }
  });

  it('asks the room nothing for values the card already held, or an empty write', async () => {
    granted = ['foreign'];
    const before = card({ photo: 'foreign', title: 'T' });
    const next = card({ photo: 'foreign', title: 'T', count: 3, long: 'x'.repeat(201) });
    expect(await foreignImageField(envOf(), PLAN, 't1', ALICE, [{ before, next }])).toBeNull();
    expect(await foreignImageField(envOf(), PLAN, 't1', ALICE, [])).toBeNull();
    expect(room.grantedImages).not.toHaveBeenCalled();
  });
});
