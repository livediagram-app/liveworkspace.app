import {
  frames,
  ops,
  participantRoom,
  send,
  tabStore,
} from '@liveworkspace/api-core/testing/room-participant-kit';
import { describe, expect, it, vi } from 'vitest';

// A Participant in the room (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Share roles"): an Editor minus
// the Review Period, the Knowledgebase Style and automations. Its element ops, article frames and page tree
// changes relay as an Editor's, with no write by the room (its editor saves, as an Editor's does); the settings and the
// style never ride its metadata. A Viewer's changes are dropped.

vi.mock('./db', async (original) =>
  (await import('@liveworkspace/api-core/testing/room-participant-kit')).withTabStore(
    await original<typeof import('./db')>(),
  ),
);

import { DocumentRoom } from './document-room/document-room';

const participant = {
  item: 'document',
  makeRoom: (state: DurableObjectState, env: never) => new DocumentRoom(state, env),
  shape: 'rectangle',
};

const { newRoom, shape } = participantRoom(participant);

const paragraph = (text: string) => ({ id: 'b1', type: 'paragraph', runs: [{ text }] });
const articleTab = (text: string) =>
  JSON.stringify({
    elements: [shape('col')],
    pages: [{ id: 'p1', kind: 'article', orientation: 'portrait', flow: 'f1' }],
    articles: { f1: { blocks: [paragraph(text)] } },
  });

describe('DocumentRoom: a Participant writes as an Editor', () => {
  it("relays a Participant's writing in an article as sent, and the room writes nothing", async () => {
    const { room, join } = newRoom();
    tabStore.data = articleTab('Hello');
    const editor = join('E', 'edit');
    const part = join('P', 'participate');
    const frame = {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: paragraph('Hello there') }],
    };
    await send(room, part, frame, 3);
    expect(ops(editor)).toEqual([expect.objectContaining({ from: 'P', op: frame })]);
    expect(frames(part)).toContainEqual(expect.objectContaining({ kind: 'cursor', ref: 3 }));
    expect(tabStore.writes).toBe(0);
  });

  it("relays an Editor's writing in an article as sent", async () => {
    const { room, join } = newRoom();
    tabStore.data = articleTab('Hello');
    const editor = join('E', 'edit');
    const reader = join('V', 'view');
    const frame = {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: paragraph('Hello there') }],
    };
    await send(room, editor, frame);
    expect(ops(reader)).toEqual([expect.objectContaining({ from: 'E', op: frame })]);
  });

  it('drops writing on a tab outside its link', async () => {
    const { room, join } = newRoom();
    tabStore.data = articleTab('Hello');
    const editor = join('E', 'edit');
    const part = join('P', 'participate');
    (part.attachment as Record<string, unknown>).tabScope = 't9';
    await send(room, part, {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: paragraph('Sneaky') }],
    });
    await send(room, part, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'update', element: shape('col', { label: 'Sneaky' }) },
    });
    expect(tabStore.writes).toBe(0);
    expect(ops(editor)).toEqual([]);
  });

  it("relays a Participant's page tree changes and elements, never the settings or the style", async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate');
    await send(room, part, { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed' } });
    await send(room, part, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'update', element: shape('col', { label: 'Changed' }) },
    });
    await send(room, part, {
      kind: 'document-meta',
      name: 'K',
      tabs: [],
      knowledgeSettings: { reviewEvery: 30 },
      knowledgeStyle: { theme: 'ink' },
    });
    const relayed = ops(editor).map((f) => f.op as Record<string, unknown>);
    expect(relayed.map((o) => o.kind)).toEqual(['tab-meta', 'el', 'document-meta']);
    expect(relayed[2]).toEqual({ kind: 'document-meta', name: 'K', tabs: [] });
    expect(tabStore.writes).toBe(0);
  });

  it('lets an Editor relay content as before, with no write by the room', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const part = join('P', 'participate');
    const op = { kind: 'el', tabId: 't1', op: { kind: 'remove', id: 'ed' } };
    await send(room, editor, op);
    expect(ops(part)).toEqual([expect.objectContaining({ from: 'E', op })]);
    expect(tabStore.writes).toBe(0);
  });

  it('drops every content op from a Viewer', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const viewer = join('V', 'view');
    await send(room, viewer, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'update', element: shape('col', { label: 'x' }) },
    });
    await send(room, viewer, {
      kind: 'article',
      tabId: 't1',
      flow: 'f1',
      ops: [{ kind: 'put', block: paragraph('x') }],
    });
    expect(ops(editor)).toEqual([]);
    expect(tabStore.writes).toBe(0);
  });
});

// A page's own fields (owner, Verify, approval) are the api's to tell (docs/specs/030-knowledgebase/verification.md
// "Share roles"): no socket's op carries them to a peer, whoever sent it, while the api's own patch still does.
describe('DocumentRoom: a page’s fields ride only the api’s op', () => {
  const verified = { owner: 'acct_x', verifiedAt: 1_800_000_000_000, verifiedBy: 'acct_x' };

  it.each([
    ['an Editor', 'edit', false],
    ['a Participant', 'participate', false],
    ['an Editor’s API token', 'edit', true],
  ] as const)(
    'relays the tab-meta of %s without knowledge, set or cleared',
    async (_who, role, token) => {
      const { room, join } = newRoom();
      const reader = join('V', 'view');
      const sender = join('S', role);
      if (token) (sender.attachment as Record<string, unknown>).apiToken = 'tok_1';
      await send(
        room,
        sender,
        { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed', knowledge: verified } },
        4,
      );
      await send(room, sender, {
        kind: 'tab-meta',
        tabId: 't1',
        patch: {},
        clear: ['knowledge', 'cover'],
      });
      await send(room, sender, { kind: 'tab-meta', tabId: 't1', patch: {}, clear: ['knowledge'] });
      expect(ops(reader).map((f) => f.op)).toEqual([
        { kind: 'tab-meta', tabId: 't1', patch: { name: 'Renamed' } },
        { kind: 'tab-meta', tabId: 't1', patch: {}, clear: ['cover'] },
        { kind: 'tab-meta', tabId: 't1', patch: {} },
      ]);
      // The sender still hears its op landed, so a save waiting on it goes on.
      expect(frames(sender)).toContainEqual(expect.objectContaining({ kind: 'cursor', ref: 4 }));
      expect(tabStore.writes).toBe(0);
    },
  );

  it('relays a writer’s whole tab without the page’s fields', async () => {
    const { room, join } = newRoom();
    const reader = join('V', 'view');
    const editor = join('E', 'edit');
    await send(room, editor, {
      kind: 'tab',
      tabId: 't1',
      tab: { id: 't1', name: 'Page', elements: [], knowledge: verified },
    });
    expect(ops(reader).map((f) => f.op)).toEqual([
      { kind: 'tab', tabId: 't1', tab: { id: 't1', name: 'Page', elements: [] } },
    ]);
  });

  it('drops a Viewer’s tab-meta whole, knowledge and all', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const viewer = join('V', 'view');
    await send(room, viewer, { kind: 'tab-meta', tabId: 't1', patch: { knowledge: verified } });
    expect(ops(editor)).toEqual([]);
  });

  it('carries the api’s own patch, set or cleared, to every open editor', async () => {
    const { room, join } = newRoom();
    const editor = join('E', 'edit');
    const reader = join('V', 'view');
    const op = { kind: 'tab-meta', tabId: 't1', patch: { knowledge: verified } };
    const cleared = { kind: 'tab-meta', tabId: 't1', patch: {}, clear: ['knowledge'] };
    for (const sent of [op, cleared]) {
      const res = await room.fetch(
        new Request('https://room/mutation', {
          method: 'POST',
          body: JSON.stringify({ op: sent }),
        }),
      );
      expect(res.status).toBe(204);
    }
    for (const s of [editor, reader]) {
      expect(ops(s)).toEqual([
        expect.objectContaining({ from: 'system', op }),
        expect.objectContaining({ from: 'system', op: cleared }),
      ]);
    }
  });
});
