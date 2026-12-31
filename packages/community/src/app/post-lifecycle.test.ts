// The room's side of a post through its document's lifecycle (liveworkspace/docs/specs/007-community/community.md
// "What lives where", "Keeping in step"): the Trash and Archived remove it at the service and the room withdraws it,
// closing its link; one hidden after reports stays hidden throughout; restoring never brings it back; a closed document
// keeps it; a team's stays listed whoever published it, unless its organisation has publishing off; one closed before the
// spaces' rule stays closed; a withdrawn row opens nothing and goes once the index has let its link go.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { CommunityStateAsk, ItemCommunityState } from '@liveworkspace/index-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityAppClient } from './client';
import {
  checkCommunityPost,
  COMMUNITY_LISTED_QUERY,
  COMMUNITY_POST_TABLE,
  openCommunityCode,
  readCommunityPost,
  saveCommunityPost,
  spaceCommunityState,
  withdrawCommunityPost,
  type CommunityDocumentMeta,
  type CommunityIndex,
  type CommunityPostDb,
} from './post';

// The room's SQLite behind the D1 surface the post uses.
function roomDb(): CommunityPostDb {
  const sql = new DatabaseSync(':memory:');
  sql.exec(COMMUNITY_POST_TABLE);
  const statement = (query: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => statement(query, next),
    first: async <T>() =>
      (sql.prepare(query).get(...(values as SQLInputValue[])) as T | undefined) ?? null,
    run: async () => sql.prepare(query).run(...(values as SQLInputValue[])),
  });
  return {
    prepare: (query: string) => statement(query),
    batch: async (statements) => {
      for (const s of statements) await s.run();
    },
  };
}

class IndexError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`index ${status}`);
    this.name = 'IndexError';
    this.status = status;
  }
}

type Item = {
  state: ItemCommunityState;
  // The organisation of its team, and whether that has publishing off.
  organisation?: string | null;
  off?: boolean;
};

// The index as the app asks it: where the one document stands (by the rule asked, unless it is older than the spaces'),
// and what revoking its link does. `unsaid`: accounts can't speak for its team.
function fakeIndex(item: Item | 'unsaid', { old = false } = {}) {
  const revoked: { code: string; byApp: boolean }[] = [];
  const asks: CommunityStateAsk[] = [];
  let revokeFails: number | null = null;
  let onAsk: () => Promise<void> = async () => {};
  const index = {
    revokeShareLink: async (code: string, options: { byApp?: boolean } = {}) => {
      if (revokeFails !== null) throw new IndexError(revokeFails);
      revoked.push({ code, byApp: options.byApp === true });
    },
  } as unknown as CommunityIndex;
  return {
    index,
    states: async ([ask]: CommunityStateAsk[]) => {
      asks.push(ask!);
      await onAsk();
      if (item === 'unsaid') return [];
      if (old || !ask!.spaces) return [{ id: ask!.id, state: item.state }];
      return [
        {
          id: ask!.id,
          state: item.state,
          spaces: true as const,
          organisation: item.organisation ?? null,
          ...(item.off ? { off: true as const } : {}),
        },
      ];
    },
    asks,
    revoked,
    failRevoke: (status: number | null) => (revokeFails = status),
    setItem: (next: Item | 'unsaid') => (item = next),
    whileAsked: (run: () => Promise<void>) => (onAsk = run),
  };
}
type FakeIndex = ReturnType<typeof fakeIndex>;

// The service: what it holds for the document, whether the spaces' rule holds for it, and the syncs it was sent (an
// away removes a listed post).
function fakeService(
  held: { state: 'listed' | 'hidden'; spaces?: boolean } | null = { state: 'listed', spaces: true },
) {
  const syncs: unknown[] = [];
  let post = held;
  const service = {
    app: 'livediagram.app',
    sync: vi.fn(async (_env: unknown, sync: { documents: { state: string }[]; gone: string[] }) => {
      syncs.push(sync);
      if (sync.gone.length > 0) post = null;
      if (sync.documents.some((d) => d.state === 'away') && post?.state === 'listed') post = null;
      return new Response(null, { status: 204 });
    }),
    readPost: vi.fn(async () => ({ post: post ? { ...post, own: true } : null, spaces: true })),
  } as unknown as CommunityAppClient;
  return { service, syncs, drop: () => (post = null) };
}

const ENV = { COMMUNITY_KEY: 'k' };
const META: CommunityDocumentMeta = { ownerId: 'user_a', teamId: null };

async function published(db: CommunityPostDb) {
  await saveCommunityPost(
    db,
    { shareCode: 'CODE2345', authorId: 'user_a', postId: 'p1', title: 'A post', anonymous: false },
    1_000,
  );
}

const check = (
  db: CommunityPostDb,
  idx: FakeIndex,
  service: CommunityAppClient,
  meta: CommunityDocumentMeta | null = META,
  now = 10_000,
) =>
  checkCommunityPost({
    env: ENV,
    db,
    service,
    documentId: 'd1',
    meta,
    states: idx.states,
    indexAs: () => idx.index,
    now,
  });

const listed = async (db: CommunityPostDb) =>
  (await db.prepare(COMMUNITY_LISTED_QUERY).first<{ listed: number }>()) !== null;

const TEAM: CommunityDocumentMeta = { ownerId: 'user_o', teamId: 'team_1' };
const synced = (state: string, over: object = {}) => ({
  documents: [{ document: 'd1', state, spaces: true, organisation: null, ...over }],
  gone: [],
});
const GONE_LINK = [{ code: 'CODE2345', byApp: true }];

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('a post through its document’s lifecycle', () => {
  it('stays listed while the document is public, whoever’s it is and whatever team it is in', async () => {
    for (const meta of [META, TEAM]) {
      const db = roomDb();
      await published(db);
      const idx = fakeIndex({ state: 'public', organisation: 'org' });
      const { service, syncs } = fakeService();
      expect(await check(db, idx, service, meta)).toMatchObject({
        sentState: 'listed',
        checkedAt: 10_000,
      });
      // Asked with the app's key, about the post alone: nobody in particular need be in the team still.
      expect(idx.asks).toEqual([{ id: 'd1', code: 'CODE2345', owner: 'user_a', spaces: true }]);
      expect(syncs).toEqual([]);
      expect(await listed(db)).toBe(true);
      expect(openCommunityCode({}, await readCommunityPost(db), meta)).toBe('CODE2345');
    }
  });

  it('to the Trash, Archived or without its link: removed at the service, withdrawn here, and not back once restored', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'away' });
    const { service, syncs } = fakeService();
    expect(await check(db, idx, service)).toBeNull();
    expect(syncs).toEqual([synced('away')]);
    expect(idx.revoked).toEqual(GONE_LINK);
    expect(await readCommunityPost(db)).toBeNull();
    idx.setItem({ state: 'public' });
    expect(await check(db, idx, service, META, 20_000)).toBeNull();
    expect(await readCommunityPost(db)).toBeNull();
  });

  it('keeps it withdrawn (opening nothing) until the index lets the link go', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'away' });
    const { service } = fakeService();
    idx.failRevoke(409);
    const kept = await check(db, idx, service);
    expect(kept).toMatchObject({ sentState: 'withdrawn', checkedAt: 10_000 });
    expect(openCommunityCode({}, kept, META)).toBeNull();
    expect(await spaceCommunityState(db)).toBeNull();
    expect(await listed(db)).toBe(false);
    // The next check only tries the link again.
    idx.failRevoke(null);
    expect(await check(db, idx, service, META, 20_000)).toBeNull();
    expect(idx.revoked).toEqual(GONE_LINK);
    expect(await readCommunityPost(db)).toBeNull();
  });

  it('takes a 404 on the link as already gone, and keeps the row on a refusal (a plain link would reopen it)', async () => {
    const db = roomDb();
    await published(db);
    const post = (await readCommunityPost(db))!;
    const idx = fakeIndex({ state: 'public' });
    idx.failRevoke(403);
    expect(await withdrawCommunityPost(db, idx.index, post, 1)).toMatchObject({
      sentState: 'withdrawn',
    });
    expect(await withdrawCommunityPost(db, null, post, 2)).toMatchObject({ checkedAt: 2 });
    idx.failRevoke(404);
    expect(await withdrawCommunityPost(db, idx.index, post, 3)).toBeNull();
    expect(await readCommunityPost(db)).toBeNull();
  });

  it('takes the link away as its publisher in a team, and as whoever’s work it is in elsewhere', async () => {
    for (const [meta, asked] of [
      [TEAM, ['user_a', 'team_1']],
      [{ ownerId: 'user_b', teamId: null }, ['user_b', null]],
    ] as const) {
      const db = roomDb();
      await published(db);
      const idx = fakeIndex({ state: 'away' });
      const as: unknown[] = [];
      await checkCommunityPost({
        env: ENV,
        db,
        service: fakeService().service,
        documentId: 'd1',
        meta,
        states: idx.states,
        indexAs: (...who) => {
          as.push(who);
          return idx.index;
        },
        now: 10_000,
      });
      expect(as).toEqual([asked]);
    }
  });

  it('its document gone, with its room asking nobody: gone', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'public' });
    const { service, syncs } = fakeService();
    expect(await check(db, idx, service, null)).toBeNull();
    expect(syncs).toEqual([{ documents: [], gone: ['d1'], spaces: true }]);
    expect(idx.asks).toEqual([]);
    expect(await readCommunityPost(db)).toBeNull();
  });

  it('hidden after reports: stays, unlisted and opening nothing, in the Trash too', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'away' });
    const hidden = fakeService({ state: 'hidden', spaces: true });
    const kept = await check(db, idx, hidden.service);
    expect(hidden.syncs).toEqual([synced('away')]);
    expect(kept).toMatchObject({ sentState: 'away', hiddenAt: 10_000 });
    expect(openCommunityCode({}, kept, META)).toBeNull();
    expect(await spaceCommunityState(db)).toBe('hidden');
    expect(idx.revoked).toEqual([]);
    expect(await listed(db)).toBe(false);
  });

  it('published again while the index was asked: the answer about the old post touches nothing', async () => {
    const again = { shareCode: 'CODE9999', authorId: 'user_a', title: 'Again', anonymous: false };
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'away' });
    idx.whileAsked(() => saveCommunityPost(db, { ...again, postId: 'p2' }, 9_000));
    const { service, syncs } = fakeService();
    expect(await check(db, idx, service)).toMatchObject({ postId: 'p2' });
    expect(syncs).toEqual([]);

    // Nor does a withdrawal whose link was let go after another post took its place.
    const old = (await readCommunityPost(db))!;
    idx.index.revokeShareLink = async () => {
      await saveCommunityPost(db, { ...again, shareCode: 'CODE8888', postId: 'p3' }, 9_500);
    };
    await withdrawCommunityPost(db, idx.index, old, 10_000);
    expect(await readCommunityPost(db)).toMatchObject({ postId: 'p3', sentState: 'listed' });
  });

  it('closed (a share password, a sign-in rule): kept, and listed again once it opens', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'closed' });
    const { service, syncs } = fakeService();
    expect(await check(db, idx, service)).toMatchObject({ sentState: 'closed' });
    expect(await listed(db)).toBe(false);
    expect(await spaceCommunityState(db)).toBeNull();
    idx.setItem({ state: 'public' });
    expect(await check(db, idx, service, META, 20_000)).toMatchObject({ sentState: 'listed' });
    expect(syncs).toEqual([synced('closed'), synced('public')]);
  });

  it('no longer held by the service (the sweep, My Shares, a closed account): withdrawn on the next check', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'public' });
    const { service, drop } = fakeService();
    drop();
    expect(await check(db, idx, service, TEAM)).toBeNull();
    expect(idx.revoked).toEqual(GONE_LINK);
    expect(idx.asks).toEqual([]);
  });
});

describe('a post in a team whose organisation turns publishing off', () => {
  it('opens nothing and is not listed here, while the service hears the document itself is as public as it was', async () => {
    const db = roomDb();
    await published(db);
    const idx = fakeIndex({ state: 'public', organisation: 'org', off: true });
    const { service, syncs } = fakeService();
    const kept = await check(db, idx, service, TEAM);
    expect(kept).toMatchObject({ sentState: 'closed' });
    expect(syncs).toEqual([synced('public', { organisation: 'org' })]);
    expect(openCommunityCode({}, kept, TEAM)).toBeNull();
    expect(await listed(db)).toBe(false);
    idx.setItem({ state: 'public', organisation: 'org' });
    expect(await check(db, idx, service, TEAM, 20_000)).toMatchObject({ sentState: 'listed' });
  });

  it('changes nothing while accounts can’t say, and asks again', async () => {
    const db = roomDb();
    await published(db);
    const { service, syncs } = fakeService();
    await expect(check(db, fakeIndex('unsaid'), service, TEAM)).rejects.toThrow();
    expect(syncs).toEqual([]);
    expect(await readCommunityPost(db)).toMatchObject({ sentState: 'listed', checkedAt: 1_000 });
  });
});

describe('a post from before the spaces’ rule', () => {
  it('closed in a team since then stays closed: it is asked about by the old rule alone', async () => {
    const db = roomDb();
    await published(db);
    await db.prepare("UPDATE community_post SET sent_state = 'closed'").run();
    const idx = fakeIndex({ state: 'closed' });
    const { service, syncs } = fakeService({ state: 'listed', spaces: false });
    const kept = await check(db, idx, service, { ownerId: 'user_a', teamId: 'team_1' });
    expect(idx.asks).toEqual([{ id: 'd1', code: 'CODE2345', owner: 'user_a' }]);
    expect(kept).toMatchObject({ sentState: 'closed' });
    expect(syncs).toEqual([]);
    expect(openCommunityCode({}, kept, { ownerId: 'user_a', teamId: 'team_1' })).toBeNull();
  });

  it('says so of an answer from an index older than the rule, so the service never removes by it', async () => {
    const db = roomDb();
    await published(db);
    const { service, syncs } = fakeService();
    await check(db, fakeIndex({ state: 'closed' }, { old: true }), service, TEAM);
    expect(syncs).toEqual([{ documents: [{ document: 'd1', state: 'closed' }], gone: [] }]);
  });
});
