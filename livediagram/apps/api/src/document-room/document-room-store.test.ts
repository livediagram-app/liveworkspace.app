import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import {
  itemStoreKit,
  OWNER,
  type World,
  as,
} from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { DocumentRoom, MAINTENANCE_EVERY_MS } from './document-room';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livediagram/document';
import { collabKeyFor } from '@liveworkspace/api-kit/collab-key';
import { LEDGER_LOCK_ELEMENTS_MAX } from '@liveworkspace/api-kit/room-ledger-store';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { mediaImages } from '../db/test-image-fixtures';
import { mediaOwner } from '../media';
import type { Env } from '../types';
import { DRAIN_TABS } from './document-outbox';

// `Bearer guest:<id>` stands in for a verified guest token.
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async (_env: unknown, request: Request) => {
    const bearer = request.headers.get('Authorization') ?? '';
    return bearer.startsWith('Bearer guest:')
      ? { kind: 'guest', guestId: bearer.slice('Bearer guest:'.length) }
      : null;
  },
  accountCredentials: () => null,
}));

const kit = itemStoreKit({
  item: 'document',
  namespace: 'DOCUMENT_ROOM',
  makeRoom: (state, env) => new DocumentRoom(state as DurableObjectState, env as Env),
  worker,
  database: () => {
    const { sql, env } = sqliteD1();
    return { sql, env: { PERSON_STORE: (env as unknown as Env).PERSON_STORE } };
  },
  setGrantVerifier: setGrantVerifierForTests,
  clearGrantCache: clearGrantCacheForTests,
  strangersHold: 'edit',
  shape: 'square',
});
const { box, create, drain, holders, index, labels, link, save, two, world } = kit;

describeStoredEmbedPictures(kit, { embeds: true });
const media = { serviceFor: mediaServiceFor, images: mediaImages, owner: mediaOwner };

describeItemStore(kit, {
  media,
  pushesCards: false,
  inbox: true,
  notesWriter: false,
  tabKind: 'diagram',
  presents: true,
  keptVersions: null,
  keepsDeleted: true,
  filed: null,
  MAINTENANCE_EVERY_MS,
});
describeItemSpeed(kit, {
  media,
  drains: { pushes: Math.ceil(200 / DRAIN_TABS), atMost: DRAIN_TABS + 2 },
});
describeItemInternal(kit, {
  keepsVersions: false,
  countsVisits: false,
  keepsReaders: false,
  threadsNameTab: true,
});
describeTabSharing(kit, { media, sharedBy: 'owner', components: false });

// A tab shared between documents (docs/specs/006-document/tab-document-many-to-many.md): each holder keeps a copy
// under the same tab id, and a write in one reaches the others when its room drains (document-room/tab-shares.ts).
describe('a tab shared between documents', () => {
  // A link made before a shared tab stayed in one scope (or one left behind by a move into a team): the next drain
  // detaches the holder in another scope and sends it nothing of the tab
  // (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "A shared tab stays in one scope").
  it('detaches a holder that is in another team now, without sending it the tab', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'TA', [{ id: 't1', name: 'Board', elements: [box('a', 'From A')] }]);
    await create(w, 'TB', [{ id: 'tb', name: 'Own', elements: [] }]);
    expect((await link(w, 'TB', 't1', 'TA')).status).toBe(200);
    // Ids of their own: the room's scope answers are kept a minute, across tests too.
    index.teamOf.set('TA', 'team-1');
    await save(w, 'TA', 'Team only');
    await drain(w, 'TA');
    expect(labels(w, 'TB')).toEqual(['From A']);
    expect(holders(w, 'TA')).toEqual([]);
    expect(holders(w, 'TB')).toEqual([]);
    expect(warn).toHaveBeenCalledWith(
      '[tab-shares] detached',
      expect.objectContaining({ to: 'TB' }),
    );
    // B's edits stay in B.
    await save(w, 'TB', 'Mine');
    await drain(w, 'TB');
    expect(labels(w, 'TA')).toEqual(['Team only']);
  });

  it('refuses to link a tab of a team canvas into a personal one', async () => {
    const w = await two();
    const teamGrant = `G.${btoa(JSON.stringify({ item: 'B', sub: OWNER, level: 'edit', tab: null, team: 'team-1', owner: OWNER, exp: 9e9 }))}`;
    const res = await w.send(
      'POST',
      '/api/documents/B/tabs/t1/link',
      { from: 'A' },
      {
        ...as(OWNER),
        'X-Index-Grant': teamGrant,
      },
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'different_scope' });
    expect(labels(w, 'B', 't1')).toBeNull();
    expect(holders(w, 'A')).toEqual([]);
  });
});

// The collaboration ledger's upkeep, end to end (liveworkspace/docs/specs/002-architecture/architecture.md "A room's
// collaboration ledger"): saves merged through the real worker and the document's own object, after the room's daily
// upkeep has cut the history nobody touched for 30 days.
describe('the collaboration ledger after its upkeep', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const card: Element = {
    id: 'card',
    type: 'shape',
    shape: 'done-check',
    x: 0,
    y: 200,
    width: 100,
    height: 100,
  };
  type StoredCard = {
    id: string;
    responses?: { participantId: string }[];
    commentThread?: { comments: { id: string }[] };
  };
  const stored = (w: World): StoredCard => {
    const row = w.items.get('A')!.db.prepare("SELECT data FROM tabs WHERE id = 't1'").get();
    const tab = JSON.parse(String(row!.data)) as { elements: StoredCard[] };
    return tab.elements.find((e) => e.id === 'card')!;
  };
  const sequence = (room: DocumentRoom, delta: unknown) =>
    room.fetch(
      new Request('https://room/mutation', {
        method: 'POST',
        body: JSON.stringify({ op: { kind: 'el-delta', tabId: 't1', elementId: 'card', delta } }),
      }),
    );
  const answer = (participantId: string) => ({
    kind: 'response',
    participantId,
    value: 'done',
    at: 1,
  });
  const withAnswers = (...ids: string[]): Element => ({
    ...card,
    responses: ids.map((participantId) => ({ participantId, value: 'done', at: 1 })),
  });
  // A whole-tab save from a client that stood at `seq` in the room.
  const save = (w: World, room: DocumentRoom, seq: number, saved: Element) =>
    w.send(
      'PUT',
      '/api/documents/A/tabs/t1',
      { id: 't1', name: 'Board', elements: [box('a'), saved] },
      { 'X-Room-Cursor': `${room.epoch}:${seq}` },
    );
  const ledgerOf = async (room: DocumentRoom) => {
    const res = await room.fetch(new Request(`https://room/ledger?tab=t1&epoch=${room.epoch}`));
    return res.json<{ elements: object }>();
  };

  // Ann answers and her save holds it; then `days` pass and the room's alarm runs its upkeep.
  async function afterUpkeep(days: number) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world();
    await create(w, 'A', [{ id: 't1', name: 'Board', elements: [box('a'), card] }]);
    const room = w.items.get('A')!.room;
    expect((await sequence(room, answer('ann'))).status).toBe(204);
    expect((await save(w, room, 1, withAnswers('ann'))).status).toBe(200);
    vi.setSystemTime(Date.now() + days * DAY);
    await room.alarm();
    return { w, room };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('cuts the entry nobody touched for 30 days, and what it held stays stored', async () => {
    const { w, room } = await afterUpkeep(40);
    expect(await ledgerOf(room)).toEqual({ elements: {} });
    expect(stored(w).responses?.map((r) => r.participantId)).toEqual(['ann']);
  });

  it("keeps a peer's answer and comment that race a stale save after the cut", async () => {
    const { w, room } = await afterUpkeep(40);
    // Bo answers, then comments; Cy's snapshot (cursor 1) has neither.
    await sequence(room, answer('bo'));
    await sequence(room, {
      kind: 'comment-add',
      comment: {
        id: 'c-bo',
        text: 'Looks good',
        createdAt: 2,
        authorName: 'Bo',
        authorColor: '#0a0',
      },
    });
    expect((await save(w, room, 1, withAnswers('ann'))).status).toBe(200);
    const after = stored(w);
    expect(after.responses?.map((r) => r.participantId).sort()).toEqual(['ann', 'bo']);
    expect(after.commentThread?.comments.map((c) => c.id)).toEqual(['c-bo']);
    // Another stale save, from someone who had seen Bo's answer but not the comment: both still stand.
    expect((await save(w, room, 2, withAnswers('ann', 'bo'))).status).toBe(200);
    expect(stored(w).commentThread?.comments.map((c) => c.id)).toEqual(['c-bo']);
  });

  it('merges what the room still holds into a save from before the cut, and logs its cursor', async () => {
    const { w, room } = await afterUpkeep(40);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await sequence(room, answer('bo'));
    // A socket back after more than 30 days away, saving before its catch-up: Bo's answer is merged; Ann's, cut ten
    // days ago, stays as stored, since a save may take away only its saver's own answer (share-roles.md "The
    // collab key").
    expect((await save(w, room, 0, withAnswers())).status).toBe(200);
    expect(stored(w).responses?.map((r) => r.participantId)).toEqual(['bo', 'ann']);
    expect(warn).toHaveBeenCalledWith('[ledger] stale cursor', { tabId: 't1', since: 0, floor: 1 });
  });

  it('cuts nothing younger than 30 days', async () => {
    const { room } = await afterUpkeep(20);
    expect(Object.keys((await ledgerOf(room)).elements)).toEqual(['card']);
  });
});

// Whole-tab writes keep other people's entries (docs/specs/013-workspace/share-roles.md "The collab key"), end to
// end: the save and the re-commit through the real worker, the lock reading the document's own room's ledger.
describe("whole-tab writes keep other people's entries", () => {
  const OLD_KEY = '6f2c1d3e-9a7b-4c5d-8e1f-0a2b3c4d5e6f';
  const BO = 'b'.repeat(32);
  const reaction = (by: string, name: string) => ({ emoji: 'heart', by, name });
  const card = (
    responses: string[],
    reactions: { emoji: string; by: string; name: string }[] = [],
  ): Element =>
    ({
      id: 'card',
      type: 'shape',
      shape: 'done-check',
      x: 0,
      y: 200,
      width: 100,
      height: 100,
      responses: responses.map((participantId) => ({ participantId, value: 'done', at: 1 })),
      commentThread: {
        resolved: false,
        comments: [
          {
            id: 'c1',
            text: 'hi',
            createdAt: 1,
            authorName: 'Bo',
            authorColor: '#0a0',
            ...(reactions.length ? { reactions } : {}),
          },
        ],
      },
    }) as Element;
  type Stored = {
    responses?: { participantId: string }[];
    commentThread: { comments: { reactions?: { by: string }[] }[] };
  };
  const storedOf = (w: World): Stored => {
    const row = w.items.get('A')!.db.prepare("SELECT data FROM tabs WHERE id = 't1'").get();
    return (JSON.parse(String(row!.data)) as { elements: Stored[] }).elements[0]!;
  };
  const answered = (w: World) => storedOf(w).responses?.map((r) => r.participantId);
  const reacted = (w: World) => storedOf(w).commentThread.comments[0]!.reactions?.map((r) => r.by);
  const put = (w: World, saved: Element, cursor?: string) =>
    w.send(
      'PUT',
      '/api/documents/A/tabs/t1',
      { id: 't1', name: 'Board', elements: [saved] },
      cursor ? { 'X-Room-Cursor': cursor } : {},
    );

  // A create keeps only its creator's entries (share-roles.md "A new document keeps only its creator's entries"), so
  // other people's are put in the stored tab directly, as their own writes would have left them.
  async function start(first: Element) {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world();
    await create(w, 'A', [{ id: 't1', name: 'Board', elements: [] }]);
    const db = w.items.get('A')!.db;
    const row = db.prepare("SELECT data FROM tabs WHERE id = 't1'").get();
    const data = { ...(JSON.parse(String(row!.data)) as object), elements: [first] };
    db.prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't1'").run(JSON.stringify(data));
    return { w, room: w.items.get('A')!.room };
  }

  it("refuses a save's made-up, changed or removed answers and reactions of anyone else", async () => {
    const { w } = await start(card(['bo'], [reaction(BO, 'Bo')]));
    const mine = await collabKeyFor(OWNER);
    const forged = card([mine, 'cy'], [reaction(mine, 'Me'), reaction('c'.repeat(32), 'Cy')]);
    expect((await put(w, forged)).status).toBe(200);
    expect(answered(w)).toEqual([mine, 'bo']);
    expect(reacted(w)).toEqual([mine, BO]);
  });

  it("keeps another person's live answer the save carries, which only the ledger holds", async () => {
    const { w, room } = await start(card([]));
    await room.fetch(
      new Request('https://room/mutation', {
        method: 'POST',
        body: JSON.stringify({
          op: {
            kind: 'el-delta',
            tabId: 't1',
            elementId: 'card',
            delta: { kind: 'response', participantId: 'bo', value: 'done', at: 1 },
          },
        }),
      }),
    );
    // The saver had seen Bo's answer (cursor 1), so the merge adds nothing: the lock's own read keeps it.
    expect((await put(w, card(['bo']), `${room.epoch}:1`)).status).toBe(200);
    expect(answered(w)).toEqual(['bo']);
  });

  it("refuses a lock read it can't take", async () => {
    const { room } = await start(card([]));
    const ask = (body: unknown) =>
      room.fetch(
        new Request('https://room/ledger-entries', { method: 'POST', body: JSON.stringify(body) }),
      );
    expect((await ask({ elements: [] })).status).toBe(400);
    expect((await ask({ tab: 't1', elements: [1] })).status).toBe(400);
    expect((await ask({ tab: 't1', elements: 'card' })).status).toBe(400);
    const many = Array.from({ length: LEDGER_LOCK_ELEMENTS_MAX + 1 }, (_, i) => `e${i}`);
    expect((await ask({ tab: 't1', elements: many })).status).toBe(400);
    expect(await (await ask({ tab: 't1', elements: ['card'], vote: true })).json()).toEqual({
      elements: {},
    });
  });

  it("collapses an old editor's duplicate reaction", async () => {
    const both = [reaction(OLD_KEY, 'Bo'), reaction(BO, 'Bo')];
    const { w } = await start(card([], both));
    expect((await put(w, card([], both))).status).toBe(200);
    expect(reacted(w)).toEqual([BO]);
  });

  it("locks a re-commit (an offline sync) over the stored tabs, and a create keeps a browser key's answer", async () => {
    const { w } = await start(card(['bo']));
    const again = await w.send('POST', '/api/documents', {
      id: 'A',
      name: 'A',
      tabs: [{ id: 't1', name: 'Board', elements: [card(['cy'])] }],
    });
    expect(again.status).toBe(201);
    expect(answered(w)).toEqual(['bo']);
    // The create itself kept the answer it carried: a browser key names nobody, as an offline canvas's own do.
    const fresh = world();
    await create(fresh, 'A', [{ id: 't1', name: 'Board', elements: [card(['cy'])] }]);
    expect(answered(fresh)).toEqual(['cy']);
  });
});
