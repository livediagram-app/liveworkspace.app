import {
  COARSE_PICTURE,
  SHARP_MARK,
  SHARP_PICTURE,
} from '@liveworkspace/model-core/testing/pictures';
import { describe, expect, it } from 'vitest';
import { as, auth, type ItemStoreKit, type StoreRoom } from './item-store-kit';
import {
  makeSocket,
  presence,
  receivedOf,
  sendFrame,
  type RoomKit,
  type TestRoom,
} from './room-kit';

// An embedded file's picture comes from the file itself (liveworkspace/docs/specs/004-index/live-embeds.md "The
// snapshot picture"): what a document holds of it is coarse, whoever reads and whatever wrote it. Every case reads what
// was sent, never what is drawn.

const embedOf = (id: string, livePoster: string) => ({
  id,
  type: 'video',
  embedProvider: 'live',
  x: 0,
  y: 0,
  width: 320,
  height: 180,
  liveItem: { app: 'liveplanner', itemId: 'plan-1' },
  liveName: 'Roadmap',
  livePoster,
});
const slotsOf = (livePoster: string) => ({
  rows: [
    {
      id: 'r1',
      slots: [
        {
          id: 's1',
          span: 12,
          content: {
            type: 'embed',
            liveItem: { app: 'livediagram', itemId: 'canvas-1' },
            liveName: 'Map',
            livePoster,
          },
        },
      ],
    },
  ],
});

/** What an item stores and hands each reader. */
export function describeStoredEmbedPictures<R extends StoreRoom>(
  kit: ItemStoreKit<R>,
  f: {
    /** Whether its canvas holds an Embed element a save may carry. */
    embeds: boolean;
    /** Whether a tab can be a Dashboard, whose slots hold embeds. */
    dashboards?: boolean;
  },
): void {
  const { item, world, create, box } = kit;

  // A tab as it was stored before the rule: written straight to the item's own database.
  async function storedBefore() {
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    const { db } = w.items.get('A')!;
    const row = db.prepare('SELECT data FROM tabs WHERE id = ?').get('t1')!;
    const body = JSON.parse(String(row.data)) as { elements: object[] };
    const data = JSON.stringify({
      ...body,
      elements: [...body.elements, embedOf('old', SHARP_PICTURE), embedOf('kept', COARSE_PICTURE)],
      ...(f.dashboards ? { kind: 'dashboard', dashboard: slotsOf(SHARP_PICTURE) } : {}),
    });
    db.prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?').run(data, 't1');
    return { w, db };
  }

  describe('an embedded file’s picture, in what an item sends', () => {
    it('is coarse for the owner, another editor, a viewer and a stranger with a link, with no edit made', async () => {
      const { w, db } = await storedBefore();
      kitLevels(kit, { guest_bo: 'edit', guest_eve: 'view' });
      for (const person of ['guest_owner', 'guest_bo', 'guest_eve', 'guest_new'])
        for (const path of ['', '/tabs', '/tabs/t1', '/shared-tabs']) {
          const res = await w.send('GET', `/api/${item}s/A${path}`, undefined, as(person));
          expect(await res.text(), `${person} ${path}`).not.toContain(SHARP_MARK);
        }
      const read = await w.send('GET', `/api/${item}s/A/tabs/t1`, undefined, as('guest_eve'));
      expect(read.status).toBe(200);
      const text = await read.text();
      // The embed itself, its link and its coarse picture are as they were.
      if (f.embeds) {
        expect(text).toContain('plan-1');
        expect(text).toContain(COARSE_PICTURE);
      }
      if (f.dashboards) expect(text).toContain('canvas-1');
      // Nothing was rewritten to send it.
      expect(String(db.prepare('SELECT data FROM tabs').get()!.data)).toContain(SHARP_MARK);
    });

    it('is coarse in a drawing, a copy and a snapshot', async () => {
      const { w } = await storedBefore();
      for (const appearance of ['light', 'dark']) {
        const path = `/api/internal/items/A/export?format=svg&appearance=${appearance}`;
        const drawn = await w.send('GET', path, undefined, auth);
        expect(drawn.status).toBeLessThan(500);
        expect(await drawn.text()).not.toContain(SHARP_MARK);
      }
      const copied = await w.send('POST', '/api/internal/items/A/copy-to/C', {}, auth);
      expect(copied.status).toBe(201);
      const taken = await w.send('POST', `/api/${item}s/A/snapshots`, { name: 'Before' });
      expect(taken.status).toBe(201);
      const held = [w.items.get('C')!.db, w.items.get('A')!.db];
      expect(String(held[0]!.prepare('SELECT data FROM tabs').get()!.data)).not.toContain(
        SHARP_MARK,
      );
      const chunks = held[1]!.prepare('SELECT data FROM snapshot_chunks').all();
      expect(chunks.length).toBeGreaterThan(0);
      for (const chunk of chunks) expect(String(chunk.data)).not.toContain(SHARP_MARK);
    });

    if (f.embeds)
      it('is taken from an older page’s save, and kept coarse', async () => {
        const w = world();
        await create(w, 'A');
        const saved = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [box('a'), embedOf('old', SHARP_PICTURE), embedOf('kept', COARSE_PICTURE)],
        });
        expect(saved.status).toBe(200);
        const { db } = w.items.get('A')!;
        const data = String(db.prepare('SELECT data FROM tabs').get()!.data);
        expect(data).not.toContain(SHARP_MARK);
        expect(data).toContain(COARSE_PICTURE);
        // The embed stands: only its picture went.
        expect(JSON.parse(data)).toHaveProperty(['elements', 1, 'liveItem', 'itemId'], 'plan-1');
      });
  });
}

function kitLevels<R extends StoreRoom>(kit: ItemStoreKit<R>, levels: Record<string, string>) {
  const own = kit.index.levelOf;
  kit.index.levelOf = (id, person) => own(id, person) ?? levels[person] ?? 'view';
}

/** What a room's live messages carry to everyone in it. */
export function describeLiveEmbedPictures<R extends TestRoom>(kit: RoomKit<R>): void {
  const { newRoom, scopedSession } = kit;
  const change = {
    kind: 'op',
    op: {
      kind: 'el',
      tabId: 't2',
      op: { type: 'upsert', element: embedOf('e1', SHARP_PICTURE) },
    },
  };

  describe('an embedded file’s picture, in a room’s live messages', () => {
    it('never goes past coarse to an editor, a viewer, or a link to one tab', () => {
      const { room, state } = newRoom();
      const sender = makeSocket();
      scopedSession(state, sender, presence('p-old', 'edit'), null);
      const readers = [
        ['p-edit', 'edit', null],
        ['p-view', 'view', null],
        ['p-one', 'view', 't2'],
      ] as const;
      const sockets = readers.map(([id, role, scope]) => {
        const ws = makeSocket();
        scopedSession(state, ws, presence(id, role), scope);
        return ws;
      });
      sendFrame(room, sender, change);
      for (const ws of sockets) {
        expect(receivedOf(ws, 'op')).toHaveLength(1);
        expect(ws.sent.join('')).toContain('plan-1');
        expect(ws.sent.join('')).not.toContain(SHARP_MARK);
      }
    });

    it('is coarse in what someone who joins late is caught up with', () => {
      const { room, state } = newRoom();
      const sender = makeSocket();
      scopedSession(state, sender, presence('p-old', 'edit'), null);
      sendFrame(room, sender, change);
      const late = makeSocket();
      scopedSession(state, late, presence('p-late', 'view'), null);
      sendFrame(room, late, { kind: 'sync', epoch: null, lastSeq: 0 });
      expect(receivedOf(late, 'catchup')[0]!.ops).toHaveLength(1);
      expect(late.sent.join('')).not.toContain(SHARP_MARK);
    });

    it('is coarse in a change the api itself sends the room', async () => {
      const { room, state } = newRoom();
      const reader = makeSocket();
      scopedSession(state, reader, presence('p-view', 'view'), null);
      await room.fetch(
        new Request('https://room/broadcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: change.op }),
        }),
      );
      expect(receivedOf(reader, 'op')).toHaveLength(1);
      expect(reader.sent.join('')).not.toContain(SHARP_MARK);
    });
  });
}
