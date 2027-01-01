import { describeOutbox } from '@liveworkspace/api-core/testing/outbox-suite';
import { fakeIndex, outboxKit, T0 } from '@liveworkspace/api-core/testing/outbox-kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { recordItemEditor } from '@liveworkspace/index-app';
import type { Element } from '@liveplanner/project';
import { deleteTabRow, upsertTab } from '../db/tabs';
import { insertItems } from '../db/items';
import { itemPersonId, presetSetup, type Item } from '@liveplanner/items';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { ACCOUNTS_ON, stubAccounts } from '../test-accounts';
import {
  DRAIN_TABS,
  drainOutbox,
  itemSummaryOf,
  readContentSummary,
  PLAN_OUTBOX,
} from './plan-outbox';

import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

const outbox = {
  item: 'project',
  store: 'plan',
  sqliteD1,
  shape: 'square',
};

describeOutbox({
  ...outbox,
  OUTBOX: PLAN_OUTBOX,
  DRAIN_TABS,
  drainOutbox,
  readContentSummary,
  itemSummaryOf,
  upsertTab,
  deleteTabRow,
  inbox: true,
  closers: false,
  namesRows: true,
  contentRule: false,
  images: false,
  reportedSaves: () => ({ env: ACCOUNTS_ON, activity: stubAccounts().activity }),
  articleCount: null,
});

const { started, keys, rows, box: anyBox } = outboxKit<SqliteD1>(outbox);
const box = (id: string, extra?: Record<string, unknown>) =>
  anyBox(id, extra) as unknown as Element;

// What a plan pushes to the index (plan-outbox.ts): the triggers key each change in the write's own transaction,
// and a drain pushes the keys with this app's key. Real SQLite (test-sqlite-d1.ts); the index is a recording fake.

describe('the outbox', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('pushes a row per Sheet cell thread, keyed by cell and named by its A1 from the stored sheet', async () => {
    const db = started();
    db.sql
      .exec(`INSERT INTO sheets (plan_id, id, tab_id, title, layout, rev, created_at, updated_at, updated_by)
      VALUES ('P', 'sheet01', 't1', 'Budget', '{"rows":["row001","row002"],"cols":["cola01","colb01"]}', 0, 1, 1, '{}')`);
    const thread = (id: string) => ({
      comments: [
        { id, text: id, createdAt: T0, authorName: 'O', authorColor: '#000', authorId: 'owner' },
      ],
      resolved: false,
    });
    const sheet = box('sh', {
      shape: 'plan-sheet',
      // A template's Sheet leaves its own label empty: the stored title names it.
      label: '',
      planSheet: { sheetId: 'sheet01' },
      cellComments: { 'row002:colb01': thread('b2'), 'row999:colb01': thread('gone') },
    });
    // A Sheet whose store is not on the tab is named by its label alone.
    const unstored = box('sh2', {
      shape: 'plan-sheet',
      label: 'Ledger',
      planSheet: { sheetId: 'elsewhere' },
      cellComments: { 'row001:cola01': thread('l1') },
    });
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sheet', elements: [sheet, unstored] }, 0);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    // Threads of the same time push in element id order (capCollabPush's total order): 'sh2' sorts before 'sh:'.
    expect(index.collab[0]!.push.threads.map((t) => [t.elementId, t.elementLabel])).toEqual([
      ['sh2:row001:cola01', 'Ledger'],
      ['sh:row002:colb01', 'Budget!B2'],
      ['sh:row999:colb01', 'Budget (Deleted Cell)'],
    ]);
  });

  it('pushes the tab again when a line moves its cell threads, and only for a tab carrying them', async () => {
    const db = started();
    db.sql
      .exec(`INSERT INTO sheets (plan_id, id, tab_id, title, layout, rev, created_at, updated_at, updated_by)
      VALUES ('P', 'sheet01', 't1', 'Budget', '{"rows":["row001","row002"],"cols":["cola01"]}', 0, 1, 1, '{}'),
             ('P', 'sheet02', 't2', 'Plain', '{"rows":["row001"],"cols":["cola01"]}', 0, 1, 1, '{}')`);
    const cells = {
      'row002:cola01': {
        comments: [{ id: 'c', text: 'c', createdAt: T0, authorName: 'O', authorColor: '#000' }],
        resolved: false,
      },
    };
    const sheet = (id: string, sheetId: string, extra: Record<string, unknown> = {}) =>
      box(id, { shape: 'plan-sheet', label: 'Budget', planSheet: { sheetId }, ...extra });
    await upsertTab(
      db.env,
      'P',
      { id: 't1', name: 'S', elements: [sheet('sh', 'sheet01', { cellComments: cells })] },
      0,
    );
    await upsertTab(db.env, 'P', { id: 't2', name: 'S2', elements: [sheet('sp', 'sheet02')] }, 0);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    expect(keys(db)).toEqual([]);
    // A row inserted above: B2 is now B3. The same layout written again, and the plain Sheet's change, queue nothing.
    db.sql.exec(
      `UPDATE sheets SET layout = '{"rows":["row000","row001","row002"],"cols":["cola01"]}' WHERE id = 'sheet01'`,
    );
    db.sql.exec(`UPDATE sheets SET layout = layout WHERE id = 'sheet01'`);
    db.sql.exec(
      `UPDATE sheets SET layout = '{"rows":["row000","row001"],"cols":["cola01"]}' WHERE id = 'sheet02'`,
    );
    expect(keys(db)).toEqual(['tab:t1']);
    await drainOutbox(db.env, 'P', index.client);
    expect(index.collab.at(-1)!.push.threads.map((t) => t.elementLabel)).toEqual(['Budget!A3']);
  });
});

describe('the cards push', () => {
  const person = async (id: string) => ({ id: await itemPersonId(id), name: id, color: '#000' });
  const card = async (
    id: string,
    key: number,
    fields: Item['fields'],
    by = 'owner',
  ): Promise<Item> => ({
    id,
    type: 'task',
    key,
    rank: 'i',
    fields: { title: `Card ${key}`, ...fields },
    rev: 1,
    createdAt: T0,
    updatedAt: T0 + key,
    createdBy: await person(by),
    updatedBy: await person(by),
  });
  const board = (): Element =>
    box('b1', {
      shape: 'plan-board',
      width: 800,
      height: 500,
      planBoard: presetSetup('bug-triage'),
    });

  it('keys a card write, and names its hashed assignee from the people the plan knows', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    const exec = (q: string, ...b: (string | number)[]) => db.sql.prepare(q).run(...b);
    // user_b edited the plan once: known from then on.
    recordItemEditor(exec, PLAN_OUTBOX, 'P', 'user_b', T0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    await insertItems(db.env, 'P', [
      await card('c1', 1, { status: 'new', assignee: await person('user_b') }),
      await card('c2', 2, { status: 'new', assignee: await person('user_stranger') }),
      await card('c3', 3, {
        comments: {
          resolved: false,
          comments: [
            {
              id: 'm1',
              authorId: 'user_c',
              authorName: 'Cat',
              authorColor: '#f00',
              text: 'hi',
              createdAt: T0 + 5,
            },
            // An agent's question with user_d's token: user_d reaches it, but it is not theirs.
            {
              id: 'm2',
              authorId: 'user_d',
              authorName: 'Dee',
              authorColor: '#0f0',
              text: 'Which build?',
              createdAt: T0 + 6,
              ai: true,
            },
          ],
        },
      }),
    ]);
    expect(keys(db)).toContain('tab:~cards');
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    info.mockRestore();
    const cards = index.collab.find((c) => c.tab === '~cards')!.push;
    expect(cards.actions.map((a) => [a.actionId, a.assigneeId, a.assignerId])).toEqual([
      ['c1', 'user_b', 'owner'],
    ]);
    expect(cards.actions[0]!.card).toMatchObject({
      key: 1,
      title: 'Card 1',
      board: { tabId: 't1', elementId: 'b1', tabName: 'Sprint' },
    });
    expect(cards.threads.map((t) => [t.elementId, t.participantIds, t.agentIds])).toEqual([
      ['c-c3', ['user_c'], ['user_d']],
    ]);
    // The card's status chip: the bug-triage board's column holding `new`, as it is now; c3 has no status, so no
    // column holds it.
    const triage = presetSetup('bug-triage').columns.find((c) => c.status === 'new')!;
    expect(cards.actions[0]!.card!.column).toEqual({
      name: triage.name,
      ...(triage.color ? { color: triage.color } : {}),
      done: false,
    });
    expect(cards.threads[0]!.card!.column).toBeNull();
    expect(rows(db, 'SELECT person_id FROM known_people')).toEqual([{ person_id: 'user_b' }]);
  });

  it('leaves a custom assignee out of the push, never counting them as unmatched', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    await insertItems(db.env, 'P', [
      await card('c1', 1, {
        status: 'new',
        assignee: { id: 'n-casey', name: 'Casey', color: '#000' },
      }),
      await card('c2', 2, { status: 'new', assignee: await person('owner') }),
    ]);
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    expect(info.mock.calls.some(([tag]) => tag === '[outbox] cards-unmatched')).toBe(false);
    info.mockRestore();
    const cards = index.collab.find((c) => c.tab === '~cards')!.push;
    expect(cards.actions.map((a) => [a.actionId, a.assigneeId])).toEqual([['c2', 'owner']]);
  });

  // The My Work calendar feed (docs/specs/026-plan/calendar-feed.md "The My Work feed"): an assigned card's days.
  it("carries an assigned card's Start and Due days, plain days only", async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    await insertItems(db.env, 'P', [
      await card('c1', 1, {
        status: 'new',
        assignee: await person('owner'),
        start: '2026-11-01',
        due: '2026-11-20',
      }),
      await card('c2', 2, {
        status: 'new',
        assignee: await person('owner'),
        due: '2026-11-20T09:00',
      }),
    ]);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    const cards = index.collab.find((c) => c.tab === '~cards')!.push;
    const byId = Object.fromEntries(cards.actions.map((a) => [a.actionId, a.card]));
    expect(byId.c1).toMatchObject({ start: '2026-11-01', due: '2026-11-20' });
    expect(byId.c2).not.toHaveProperty('due');
    expect(byId.c2).not.toHaveProperty('start');
  });

  it("pushes one action a person a card's notifying Person fields tell, by its type", async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    const type = (id: string, extra: Record<string, unknown>) => ({
      id,
      label: id,
      newTitle: `New ${id}`,
      glyph: 'bug',
      color: '#dc2626',
      fields: ['title', 'status', 'assignee', 'f-reviewer', 'f-qa'],
      custom: [
        { id: 'f-reviewer', label: 'Reviewer', kind: 'person', notifies: true },
        { id: 'f-qa', label: 'QA', kind: 'person', notifies: true },
      ],
      ...extra,
    });
    db.sql.prepare(`UPDATE plan SET item_types = ? WHERE id = 'P'`).run(
      JSON.stringify({
        version: 1,
        types: [type('review', {}), type('chore', { assigneeNotifies: false })],
      }),
    );
    await insertItems(db.env, 'P', [
      {
        ...(await card('c1', 1, {
          status: 'new',
          assignee: await person('owner'),
          'f-reviewer': await person('user_b'),
          'f-qa': await person('owner'),
        })),
        type: 'review',
      },
      {
        ...(await card('c2', 2, { status: 'new', assignee: await person('owner') })),
        type: 'chore',
      },
    ]);
    const exec = (q: string, ...b: (string | number)[]) => db.sql.prepare(q).run(...b);
    recordItemEditor(exec, PLAN_OUTBOX, 'P', 'user_b', T0);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    const cards = index.collab.find((c) => c.tab === '~cards')!.push;
    expect(cards.actions.map((a) => [a.elementId, a.actionId, a.assigneeId])).toEqual([
      ['c1', 'c1', 'owner'],
      ['c1', 'c1~f-reviewer', 'user_b'],
    ]);
    expect(cards.actions[0]!.card).toMatchObject({ typeLabel: 'review' });
  });

  // Card prefixes across plans (docs/specs/026-plan/item-types.md "Card number prefixes" "Across plans"): the Inbox,
  // its notices and My Work have no plan's types, so each card carries its prefixed ref.
  it("carries each card's prefixed ref, none for a type the catalogue lacks", async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    await drainOutbox(db.env, 'P', fakeIndex().client);
    db.sql.prepare(`UPDATE plan SET item_types = ? WHERE id = 'P'`).run(
      JSON.stringify({
        version: 1,
        types: [
          {
            id: 'wi',
            label: 'Work Item',
            newTitle: 'New Work Item',
            glyph: 'bug',
            color: '#dc2626',
            fields: ['title', 'status', 'assignee'],
          },
        ],
      }),
    );
    await insertItems(db.env, 'P', [
      {
        ...(await card('c1', 100, { status: 'new', assignee: await person('owner') })),
        type: 'wi',
      },
      {
        ...(await card('c2', 7, { status: 'new', assignee: await person('owner') })),
        type: 'gone',
      },
    ]);
    const index = fakeIndex();
    await drainOutbox(db.env, 'P', index.client);
    const cards = index.collab.find((c) => c.tab === '~cards')!.push;
    const byId = Object.fromEntries(cards.actions.map((a) => [a.actionId, a.card]));
    expect(byId.c1).toMatchObject({ key: 100, ref: 'WI-100' });
    expect(byId.c2).toMatchObject({ key: 7 });
    expect(byId.c2).not.toHaveProperty('ref');
  });

  it('pushes 1,000 cards among 500 known people within budget', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't1', name: 'Sprint', elements: [board()] }, 0);
    const people = Array.from({ length: 500 }, (_, i) => `user_${i}`);
    const exec = (q: string, ...b: (string | number)[]) => db.sql.prepare(q).run(...b);
    people.forEach((p, i) => recordItemEditor(exec, PLAN_OUTBOX, 'P', p, T0 + i));
    await drainOutbox(db.env, 'P', fakeIndex().client);
    const cards = await Promise.all(
      Array.from({ length: 1_000 }, async (_, i) =>
        card(`c${i}`, i + 1, { status: 'new', assignee: await person(people[i % 500]!) }),
      ),
    );
    await insertItems(db.env, 'P', cards);
    const index = fakeIndex();
    const start = cpuNowMs();
    await drainOutbox(db.env, 'P', index.client);
    const took = cpuNowMs() - start;
    expect(index.collab.find((c) => c.tab === '~cards')!.push.actions).toHaveLength(500);
    // Measured about 17 ms on a laptop (500 hashes, 1,000 cards); the budget leaves room for a slow CI runner.
    expect(took).toBeLessThan(cpuBudgetMs(1_000));
  });
});

const dashboardOf = (content: unknown) => ({
  rows: [{ id: 'r', height: 200, slots: [{ id: 's', span: 12, content }] }],
});

describe('readContentSummary', () => {
  it('counts a Form tab with no elements as content', async () => {
    const db = started();
    await upsertTab(
      db.env,
      'P',
      { id: 'f', name: 'Form', elements: [], form: { heading: 'Sign up' } } as never,
      0,
    );
    // A form is no drawn element: its tab counts none, and is still content.
    db.sql.exec("UPDATE tabs SET element_count = 0 WHERE id = 'f'");
    const { summary } = await readContentSummary(db.env, 'P');
    expect(summary).toMatchObject({ hasContent: true, firstTabCount: 0 });
  });

  // docs/specs/013-workspace/empty-project-cleanup.md: neither is an element, and the clean-up must never take them.
  it.each([
    [
      'a Dashboard with a note',
      { dashboard: dashboardOf({ type: 'note', title: '', text: 'Hi' }) },
    ],
    ['a Session', { session: { setup: { typeIds: [], statuses: [] } } }],
  ])('counts %s as content', async (_name, held) => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [], ...held } as never, 0);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
    db.sql.exec('UPDATE tabs SET element_count = 0');
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
  });

  it('is empty for a Dashboard whose slots hold nothing', async () => {
    const db = started();
    const tab = { id: 't', name: 'T', elements: [], dashboard: dashboardOf(undefined) };
    await upsertTab(db.env, 'P', tab as never, 0);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(false);
  });

  it('counts a card as content, even with no board drawn', async () => {
    const db = started();
    await upsertTab(db.env, 'P', { id: 't', name: 'T', elements: [] }, 0);
    const owner = { id: await itemPersonId('owner'), name: 'owner', color: '#000' };
    await insertItems(db.env, 'P', [
      {
        id: 'c1',
        type: 'task',
        key: 1,
        rank: 'i',
        fields: { title: 'Card 1' },
        rev: 1,
        createdAt: T0,
        updatedAt: T0,
        createdBy: owner,
        updatedBy: owner,
      },
    ]);
    expect((await readContentSummary(db.env, 'P')).summary.hasContent).toBe(true);
  });
});
