// A Plan card's status moves in its assignees' Inbox (liveworkspace/docs/specs/004-index/blueprints/inbox.md "Card
// notices"): each move pushed to `card-moves` tells every account the card is assigned to, the mover aside, once.
import {
  CARD_MOVES_MAX,
  COLLAB_CARDS_TAB,
  cardNoticeKey,
  type CollabActionInput,
  type CollabCard,
  type InboxResponse,
} from '@liveworkspace/index-client';
import { describe, expect, it } from 'vitest';
import { cardMoveOf, cardNoticeOf, cardSnapshotOf } from './card-notices';
import { body, call, h, makeItem, person, useHarness } from './test-support';

useHarness();

const asApp = (path: string, payload: unknown, app = 'liveplanner', key = 'lp-key') =>
  call(path, { method: 'PUT', auth: key, headers: { 'X-Index-App': app }, body: payload });

const inbox = async (auth: string) => body<InboxResponse>(await call('/inbox', { auth }));

const card: CollabCard = {
  key: 12,
  ref: 'WI-12',
  type: 'task',
  typeLabel: 'Task',
  title: 'Ship it',
  board: { tabId: 'tab-1', elementId: 'board-1', title: 'Sprint', tabName: 'Board' },
  column: { name: 'Doing', color: '#f97316', done: false },
};

const action = (patch: Partial<CollabActionInput>): CollabActionInput => ({
  elementId: 'card-1',
  actionId: 'card-1',
  elementLabel: 'Sprint',
  name: '#12 Ship it',
  status: 'open',
  assigneeId: 'user_b',
  assignerId: 'user_a',
  teamId: 'team1',
  createdAt: 1,
  updatedAt: 2,
  card,
  ...patch,
});

const move = (patch: Record<string, unknown> = {}) => ({
  cardId: 'card-1',
  cardKey: 12,
  card: 'Ship it',
  from: 'To Do',
  to: 'Doing',
  actorId: 'user_a',
  actorName: 'Ada',
  at: Date.now() - 1_000,
  ...patch,
});

const noticeRows = () =>
  h.db.sql
    .prepare(`SELECT id, person_id, rule FROM automation_notices ORDER BY person_id, id`)
    .all() as { id: string; person_id: string; rule: string }[];

// Ada and Bob share team1's plan; card-1 is Bob's (the Assignee) and Cat's (a Reviewer field), card-2 nobody's.
async function teamPlan() {
  const teams = { teams: [{ id: 'team1' }] };
  const ada = await person('user_a', teams);
  const bob = await person('user_b', teams);
  const cat = await person('user_c', teams);
  const plan = await makeItem(ada.auth, { title: 'Plan', teamId: 'team1' });
  const pushed = await asApp(`/app/items/${plan.id}/collab/${COLLAB_CARDS_TAB}`, {
    threads: [],
    actions: [
      action({}),
      action({ actionId: 'card-1~reviewer', assigneeId: 'user_c' }),
      action({ elementId: 'card-2', actionId: 'card-2', assigneeId: null }),
    ],
  });
  expect(pushed.status).toBe(204);
  const moves = (payload: unknown) => asApp(`/app/items/${plan.id}/card-moves`, payload);
  return { ada, bob, cat, plan, moves };
}

describe('card moves in the Inbox', () => {
  it('tell each assignee once, never the mover, and no one for a card nobody holds', async () => {
    const { ada, bob, cat, plan, moves } = await teamPlan();
    const m = move();
    expect((await moves({ moves: [m, move({ cardId: 'card-2' })] })).status).toBe(204);
    // Sent again (a retried drain): nothing new.
    expect((await moves({ moves: [m] })).status).toBe(204);
    expect(noticeRows().map((r) => [r.person_id, r.rule, r.id.slice(0, 3)])).toEqual([
      ['user_b', '', 'cn:'],
      ['user_c', '', 'cn:'],
    ]);
    const forBob = await inbox(bob.auth);
    expect(forBob.cardNotices).toEqual([
      {
        id: expect.stringMatching(/^cn:[0-9a-f]{64}$/),
        app: 'liveplanner',
        itemId: plan.id,
        itemTitle: 'Plan',
        itemTeamId: 'team1',
        kind: 'status',
        card: { ...card, id: 'card-1' },
        from: 'To Do',
        to: 'Doing',
        fromName: null,
        toName: null,
        by: { id: 'user_a', name: 'Ada' },
        at: m.at,
      },
    ]);
    expect(forBob.notices).toEqual([]);
    expect((await inbox(cat.auth)).cardNotices).toHaveLength(1);
    // Ada moved it: hers is none.
    expect((await inbox(ada.auth)).cardNotices).toEqual([]);
  });

  it('carries the states’ names beside their ids, as the app names them', async () => {
    const { bob, moves } = await teamPlan();
    await moves({
      moves: [
        move({ from: 'review~ctzr', to: 'doing~ctzr', fromName: 'Under Review', toName: 'Doing' }),
      ],
    });
    const [notice] = (await inbox(bob.auth)).cardNotices!;
    expect(notice).toMatchObject({
      from: 'review~ctzr',
      to: 'doing~ctzr',
      fromName: 'Under Review',
      toName: 'Doing',
    });
  });

  it('tells the card’s own assignee when someone unnamed moves it', async () => {
    const { bob, moves } = await teamPlan();
    await moves({ moves: [move({ actorId: undefined, actorName: undefined })] });
    const [notice] = (await inbox(bob.auth)).cardNotices!;
    expect(notice!.by).toEqual({ id: null, name: null });
  });

  it('keeps card notices and a rule’s notices apart, and skips a row that does not read', async () => {
    const { bob, plan, moves } = await teamPlan();
    await moves({ moves: [move()] });
    const now = Date.now();
    const insert = h.db.sql.prepare(
      `INSERT INTO automation_notices (id, person_id, app, item_id, rule, text, at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    insert.run('an:rule', 'user_b', 'liveplanner', plan.id, 'Nightly', 'Check the board', now);
    insert.run('cn:broken', 'user_b', 'liveplanner', plan.id, '', 'not json', now);
    insert.run('cn:half', 'user_b', 'liveplanner', plan.id, '', '{"cardId":"card-1"}', now);
    const read = await inbox(bob.auth);
    expect(read.notices!.map((n) => n.id)).toEqual(['an:rule']);
    expect(read.cardNotices!.map((n) => n.card.id)).toEqual(['card-1']);
  });

  it('lists a card notice’s key in the read state', async () => {
    const { bob, moves } = await teamPlan();
    await moves({ moves: [move()] });
    const [notice] = (await inbox(bob.auth)).cardNotices!;
    const key = cardNoticeKey(notice!);
    const marked = await call('/inbox/read', {
      method: 'PUT',
      auth: bob.auth,
      body: { read: [{ key, at: notice!.at }], done: [{ key, at: notice!.at }] },
    });
    expect(marked.status).toBe(204);
    const read = (await inbox(bob.auth)).read!;
    expect(read.at).toEqual({ [key]: notice!.at });
    expect(read.done).toEqual({ [key]: notice!.at });
  });

  it('shows nothing to an assignee who no longer reaches the plan', async () => {
    const { plan, moves } = await teamPlan();
    await moves({ moves: [move()] });
    const gone = await person('user_b');
    expect((await inbox(gone.auth)).cardNotices).toEqual([]);
    expect(plan.id).toBeTruthy();
  });

  it('takes a malformed push and moves past the cap without telling anyone of them', async () => {
    const { bob, moves } = await teamPlan();
    for (const payload of [{ moves: 'anything' }, {}, { moves: [null, { cardId: 'card-1' }] }]) {
      expect((await moves(payload)).status).toBe(204);
    }
    expect(noticeRows()).toEqual([]);
    const past = Array.from({ length: CARD_MOVES_MAX }, (_, i) =>
      move({ cardId: 'card-2', at: i + 1 }),
    );
    expect((await moves({ moves: [...past, move()] })).status).toBe(204);
    expect((await inbox(bob.auth)).cardNotices).toEqual([]);
  });
});

describe('cardMoveOf', () => {
  it('takes a move, cutting its words, and refuses a malformed one', () => {
    expect(
      cardMoveOf(move({ from: 'x'.repeat(300), actorName: '', toName: 'y'.repeat(300) })),
    ).toMatchObject({
      cardId: 'card-1',
      from: 'x'.repeat(200),
      fromName: null,
      toName: 'y'.repeat(200),
      to: 'Doing',
      actorId: 'user_a',
      actorName: null,
    });
    for (const bad of [
      null,
      'move',
      move({ cardId: '' }),
      move({ from: 1 }),
      move({ at: -1 }),
      move({ at: 1.5 }),
    ]) {
      expect(cardMoveOf(bad)).toBeNull();
    }
  });
});

describe('cardSnapshotOf and cardNoticeOf', () => {
  it('keep a card’s parts and refuse one with no title', () => {
    expect(cardSnapshotOf(card)).toEqual(card);
    expect(cardSnapshotOf({ ...card, board: null, column: undefined, ref: undefined })).toEqual({
      key: 12,
      type: 'task',
      typeLabel: 'Task',
      title: 'Ship it',
      board: null,
      column: null,
    });
    expect(cardSnapshotOf({ ...card, title: 7 })).toBeNull();
  });

  it('reads a row, or nothing for one whose text does not read', () => {
    const row = (text: string) => ({ id: 'cn:x', app: 'liveplanner', item_id: 'i', at: 5, text });
    const facts = { cardId: 'c', from: 'A', to: 'B', by: { id: 'user_a' }, card };
    expect(cardNoticeOf(row(JSON.stringify(facts)))).toMatchObject({
      card: { ...card, id: 'c' },
      by: { id: 'user_a', name: null },
      itemTeamId: null,
    });
    for (const text of ['', '[]', 'null', JSON.stringify({ ...facts, card: null })]) {
      expect(cardNoticeOf(row(text))).toBeNull();
    }
  });
});
