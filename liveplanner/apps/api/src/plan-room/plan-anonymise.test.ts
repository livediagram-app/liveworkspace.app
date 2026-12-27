import { describe, expect, it } from 'vitest';
import { ANONYMISED_NAME, anonymiseReactionsText } from '@liveworkspace/index-app';
import { itemPersonId, type Item } from '@liveplanner/items';
import { sqliteD1 } from '../test-sqlite-d1';
import { appendItemHistory, readItemHistory } from '../db/item-history';
import { listItems } from '../db/items';
import { readSheetHead } from '../db/sheets';
import { listHomeThreads } from '../db/card-threads';
import { anonymisePlan } from './plan-anonymise';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';

// A closed account's name off a plan that outlives them (plan-anonymise.ts): here, the card history they wrote
// (docs/specs/026-plan/items.md "History"), which names its authors by their hashed id as the cards do.
describe('anonymisePlan', () => {
  it('names a closed account’s history entries Deleted account, and leaves everyone else’s', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_gone', 'Plan', 0, 1, 1)`);
    db.sql
      .exec(`INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at,
                   created_by, updated_by) VALUES ('P', 'card-0001', 'task', 1, 'i', '{}', 1, 0, 0, '{}', '{}')`);
    const gone = { id: await itemPersonId('user_gone'), name: 'Gone Person', color: '#2563eb' };
    const kept = { id: await itemPersonId('user_kept'), name: 'Kept Person', color: '#dc2626' };
    const card = (by: Item['createdBy'], at: number): Item => ({
      id: 'card-0001',
      type: 'task',
      key: 1,
      rank: 'i',
      fields: { title: `t${at}` },
      rev: at,
      createdAt: 0,
      updatedAt: at,
      createdBy: by,
      updatedBy: by,
    });
    await appendItemHistory(db.env, 'P', [{ before: null, after: card(gone, 1) }]);
    await appendItemHistory(db.env, 'P', [{ before: card(gone, 1), after: card(kept, 2) }]);

    await anonymisePlan(db.env, 'P', 'user_gone');

    const names = db.sql
      .prepare("SELECT by ->> '$.name' AS name FROM item_history ORDER BY id")
      .all()
      .map((r) => r.name);
    expect(names).toEqual([ANONYMISED_NAME, 'Kept Person']);
    expect(JSON.stringify(db.sql.prepare('SELECT by FROM item_history').all())).not.toContain(
      gone.id,
    );
  });

  // A field set to them (Assignee, a Person field) keeps their hashed id beside the name in the stored row, so the
  // name goes with the account and a namesake's stays; the row read back never carries the id.
  it('names a closed account Deleted account where a card’s history says a field was set to them', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = { id: await itemPersonId('user_gone'), name: 'Sam Lee', color: '#2563eb' };
    const namesake = { id: await itemPersonId('user_kept'), name: 'Sam Lee', color: '#dc2626' };
    const card = (id: string, at: number, fields: Item['fields']): Item => ({
      id,
      type: 'task',
      key: at,
      rank: 'i',
      fields,
      rev: at,
      createdAt: 0,
      updatedAt: at,
      createdBy: namesake,
      updatedBy: namesake,
    });
    const add = (id: string, key: number, fields: Item['fields']) =>
      db.sql
        .prepare(
          `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by,
                              updated_by) VALUES ('P', ?, 'task', ?, 'i', ?, 1, 0, 0, '{}', '{}')`,
        )
        .run(id, key, JSON.stringify(fields));
    add('card-0001', 1, { assignee: gone });
    // Rows from before a change kept the id: the last one to set a field that still holds them is theirs.
    add('card-old1', 2, { assignee: gone, reviewer: namesake });
    const old = (item: string, changes: unknown[]) =>
      db.sql
        .prepare(
          "INSERT INTO item_history (plan_id, item_id, at, by, changes) VALUES ('P', ?, ?, ?, ?)",
        )
        .run(item, Date.now(), JSON.stringify(namesake), JSON.stringify(changes));
    old('card-old1', [{ kind: 'set', field: 'assignee', value: 'Sam Lee' }]);
    old('card-old1', [
      { kind: 'moved', from: 'todo', to: 'doing' },
      { kind: 'set', field: 'assignee', value: 'Sam Lee' },
      { kind: 'set', field: 'reviewer', value: 'Sam Lee' },
    ]);
    const now = Date.now();
    await appendItemHistory(db.env, 'P', [
      {
        before: card('card-0001', now, { title: 'A' }),
        after: card('card-0001', now + 1, { title: 'B', assignee: gone, reviewer: namesake }),
      },
    ]);

    await anonymisePlan(db.env, 'P', 'user_gone');
    await anonymisePlan(db.env, 'P', 'user_gone');

    const changesOf = async (id: string) =>
      (await readItemHistory(db.env, 'P', id, now)).map((e) => e.changes);
    expect(await changesOf('card-0001')).toEqual([
      [
        { kind: 'set', field: 'title', value: 'B' },
        { kind: 'set', field: 'assignee', value: ANONYMISED_NAME },
        { kind: 'set', field: 'reviewer', value: 'Sam Lee' },
      ],
    ]);
    expect(await changesOf('card-old1')).toEqual([
      [
        { kind: 'moved', from: 'todo', to: 'doing' },
        { kind: 'set', field: 'assignee', value: ANONYMISED_NAME },
        { kind: 'set', field: 'reviewer', value: 'Sam Lee' },
      ],
      [{ kind: 'set', field: 'assignee', value: 'Sam Lee' }],
    ]);
    expect(JSON.stringify(db.sql.prepare('SELECT * FROM item_history').all())).not.toContain(
      gone.id,
    );
  });

  // Created By and Last Edited By hold a JSON person keyed by the hashed id, as history does (items.md "Created and
  // Last Edited"); a raw id there is a card from before cards held a person.
  it('names a closed account Deleted account in the Created By and Last Edited By of their cards', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = JSON.stringify({
      id: await itemPersonId('user_gone'),
      name: 'Gone Person',
      color: '#2563eb',
    });
    const kept = JSON.stringify({
      id: await itemPersonId('user_kept'),
      name: 'Kept Person',
      color: '#dc2626',
    });
    const cards: [string, string, string][] = [
      ['made', gone, kept],
      ['edited', kept, gone],
      ['both', gone, gone],
      ['theirs', kept, kept],
      ['legacy', 'user_gone', 'not json'],
      ['older', 'deleted', kept],
    ];
    cards.forEach(([id, by, editedBy], i) =>
      db.sql
        .prepare(
          `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by,
                              updated_by) VALUES ('P', ?, 'task', ?, 'i', '{}', 1, 0, 0, ?, ?)`,
        )
        .run(id, i + 1, by, editedBy),
    );
    db.sql
      .prepare(
        `INSERT INTO sheets (plan_id, id, tab_id, title, layout, rev, created_at, updated_at, updated_by)
         VALUES ('P', 's1', 't', 'S', '{}', 1, 1, 1, ?), ('P', 's2', 't', 'S', '{}', 1, 1, 1, ?)`,
      )
      .run(gone, kept);

    expect(await anonymisePlan(db.env, 'P', 'user_gone')).toBe(5);

    const read = Object.fromEntries(
      (await listItems(db.env, 'P')).map((c) => [c.id, [c.createdBy.name, c.updatedBy.name]]),
    );
    const D = ANONYMISED_NAME;
    expect(read).toEqual({
      made: [D, 'Kept Person'],
      edited: ['Kept Person', D],
      both: [D, D],
      theirs: ['Kept Person', 'Kept Person'],
      legacy: [D, 'Someone'],
      older: [D, 'Kept Person'],
    });
    expect((await readSheetHead(db.env, 'P', 's1'))?.updatedBy.name).toBe(D);
    expect((await readSheetHead(db.env, 'P', 's2'))?.updatedBy.name).toBe('Kept Person');
    const stored = JSON.stringify(db.sql.prepare('SELECT created_by, updated_by FROM items').all());
    expect(stored).not.toContain('Gone Person');
    expect(stored).not.toContain('user_gone');
    // Running it again changes nothing.
    expect(await anonymisePlan(db.env, 'P', 'user_gone')).toBe(0);
  });

  // A card's people are held by hashed id beside a name (items.md "Created and Last Edited"): its Assignee, a Person
  // field of one or several, a Time Spent field; and so are a Session tab's presenters.
  it('names a closed account Deleted account where a card or a Session tab holds it as a person', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = { id: await itemPersonId('user_gone'), name: 'Gone Person', color: '#2563eb' };
    const guest = { id: await itemPersonId('guest_gone'), name: 'Gone Guest', color: '#2563eb' };
    const kept = { id: await itemPersonId('user_kept'), name: 'Kept Person', color: '#dc2626' };
    const entry = { id: 'entry-1', by: gone.id, minutes: 30, at: 1 };
    const fields = {
      title: 'Card',
      assignee: gone,
      f_people: [gone, kept, guest],
      f_owner: kept,
      f_time: {
        people: {
          [gone.id]: { name: gone.name, color: gone.color },
          [kept.id]: { name: kept.name },
        },
        entries: [entry, { ...entry, id: 'entry-2', by: kept.id }],
        running: [],
      },
      votes: { [gone.id]: 2 },
    };
    const insert = db.sql.prepare(
      `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by,
                          updated_by) VALUES ('P', ?, 'task', ?, 'i', ?, 1, 0, 0, '{}', '{}')`,
    );
    insert.run('theirs', 1, JSON.stringify(fields));
    insert.run('other', 2, JSON.stringify({ assignee: kept }));
    db.sql.exec(
      `INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES ('t', 'T', '{}', 1, 0, 1)`,
    );
    db.sql.exec(
      `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('P', 't', 0, 1)`,
    );
    db.sql
      .prepare("UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 't'")
      .run(
        JSON.stringify({ elements: [], session: { presenters: { a: gone, b: kept, c: null } } }),
      );

    await anonymisePlan(db.env, 'P', 'user_gone', ['guest_gone']);

    const closed = { id: 'deleted', name: ANONYMISED_NAME, color: '#94a3b8' };
    const read = (id: string) =>
      JSON.parse(
        (db.sql.prepare('SELECT fields FROM items WHERE id = ?').get(id) as { fields: string })
          .fields,
      ) as unknown;
    expect(read('theirs')).toEqual({
      ...fields,
      assignee: closed,
      f_people: [closed, kept],
      f_time: {
        people: {
          deleted: { name: ANONYMISED_NAME, color: '#94a3b8' },
          [kept.id]: { name: kept.name },
        },
        entries: [
          { ...entry, by: 'deleted' },
          { ...entry, id: 'entry-2', by: kept.id },
        ],
        running: [],
      },
    });
    expect(read('other')).toEqual({ assignee: kept });
    const tab = db.sql.prepare("SELECT data FROM tabs WHERE id = 't'").get() as { data: string };
    expect(JSON.parse(tab.data)).toMatchObject({
      session: { presenters: { a: closed, b: kept, c: null } },
    });
    // Running it again changes nothing.
    expect(await anonymisePlan(db.env, 'P', 'user_gone', ['guest_gone'])).toBe(0);
  });

  // A card thread names its resolver and its comments' reactors by hashed id beside their names
  // (comment-reactions.md "On a card's comment threads"); a thread or reaction from before that holds only a name.
  it('names a closed account Deleted account where it resolved a thread or reacted, and leaves older rows', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = await itemPersonId('user_gone');
    const kept = await itemPersonId('user_kept');
    const starter = JSON.stringify({ name: 'Kept Person', color: '#dc2626' });
    const comments = JSON.stringify([
      {
        id: 'c1',
        authorName: 'Kept Person',
        text: 'hi',
        at: 1,
        reactions: [
          { emoji: 'heart', by: 'k-gone', name: 'Gone Person', person: gone },
          { emoji: 'heart', by: 'k-kept', name: 'Kept Person', person: kept },
          { emoji: 'eyes', by: 'k-gone', name: 'Gone Person' },
        ],
      },
    ]);
    const plain = JSON.stringify([{ id: 'c2', authorName: 'Kept Person', text: 'yo', at: 1 }]);
    const insert = db.sql.prepare(
      `INSERT INTO card_threads (plan_id, id, resolved, resolved_by, resolved_by_id, resolved_at, comments,
                                 created_at, created_by, updated_at, cards) VALUES ('P', ?, ?, ?, ?, ?, ?, 1, ?, 1, '[]')`,
    );
    insert.run('reacted', 0, null, null, null, comments, starter);
    insert.run('resolved', 1, 'Gone Person', gone, 5, plain, starter);
    insert.run('older', 1, 'Gone Person', null, 5, plain, starter);
    insert.run('kept', 1, 'Kept Person', kept, 5, plain, starter);

    await anonymisePlan(db.env, 'P', 'user_gone');

    const threads = Object.fromEntries((await listHomeThreads(db.env, 'P')).map((t) => [t.id, t]));
    const D = ANONYMISED_NAME;
    expect(threads.reacted!.comments[0]!.reactions!.map((r) => r.name)).toEqual([
      D,
      'Kept Person',
      'Gone Person',
    ]);
    expect(threads.reacted!.comments[0]!.reactions![0]).not.toHaveProperty('person', gone);
    expect(threads.resolved).toMatchObject({ resolvedBy: D, resolvedById: 'deleted' });
    expect(threads.older!.resolvedBy).toBe('Gone Person');
    expect(threads.kept).toMatchObject({ resolvedBy: 'Kept Person', resolvedById: kept });
    // Running it again changes nothing.
    expect(await anonymisePlan(db.env, 'P', 'user_gone')).toBe(0);
  });

  // The room stamps a canvas reaction's `person` (docs/specs/012-collaboration/comment-reactions.md), so a tab's own
  // comment threads are found by hashed id too.
  it('names a closed account Deleted account where it reacted on a canvas comment', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = await itemPersonId('user_gone');
    const kept = await itemPersonId('user_kept');
    const reactions = [
      { emoji: 'heart', by: 'k-gone', name: 'Gone Person', person: gone },
      { emoji: 'heart', by: 'k-kept', name: 'Kept Person', person: kept },
    ];
    const comment = { id: 'c1', authorName: 'Kept Person', text: 'hi', at: 1, reactions };
    const data = JSON.stringify({
      id: 't1',
      name: 'T',
      elements: [
        { id: 'e1', type: 'shape', commentThread: { resolved: false, comments: [comment] } },
      ],
    });
    db.sql
      .prepare(`INSERT INTO tabs (id, name, data, updated_at, rev) VALUES ('t1', 'T', ?, 1, 0)`)
      .run(data);
    db.sql.exec(
      `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('P', 't1', 0, 1)`,
    );

    await anonymisePlan(db.env, 'P', 'user_gone');

    const row = db.sql.prepare(`SELECT data, rev FROM tabs WHERE id = 't1'`).get() as {
      data: string;
      rev: number;
    };
    type Stored = {
      elements: {
        commentThread: { comments: { reactions: { name: string; person?: string }[] }[] };
      }[];
    };
    const stored = (JSON.parse(row.data) as Stored).elements[0]!.commentThread.comments[0]!
      .reactions;
    expect(stored.map((r) => r.name)).toEqual([ANONYMISED_NAME, 'Kept Person']);
    expect(stored[0]!.person).not.toBe(gone);
    expect(row.rev).toBe(1);
    expect(await anonymisePlan(db.env, 'P', 'user_gone')).toBe(0);
  });

  // What they left as a guest before signing in is recorded under the guest's id and its hashes; the index names the
  // guests merged into the account (Work Tracker 1241), and each reads Deleted account as the account's does.
  it('names what a closed account left as a merged guest Deleted account, and no other guest', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const asGuest = await itemPersonId('guest_was');
    const other = await itemPersonId('guest_other');
    const reaction = (person: string, name: string) => ({
      emoji: 'heart',
      by: `k-${name}`,
      name,
      person,
    });
    const data = JSON.stringify({
      id: 't1',
      name: 'T',
      elements: [
        {
          id: 'e1',
          type: 'shape',
          commentThread: {
            resolved: false,
            comments: [
              {
                id: 'c1',
                authorId: 'guest_was',
                authorName: 'Was A Guest',
                text: 'hi',
                at: 1,
                reactions: [reaction(asGuest, 'Was A Guest'), reaction(other, 'Other Guest')],
              },
            ],
          },
        },
      ],
    });
    db.sql
      .prepare(`INSERT INTO tabs (id, name, data, updated_at, rev) VALUES ('t1', 'T', ?, 1, 0)`)
      .run(data);
    db.sql.exec(
      `INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('P', 't1', 0, 1)`,
    );
    const thread = JSON.stringify([
      { id: 'c2', text: 'yo', at: 1, reactions: [reaction(asGuest, 'Was A Guest')] },
    ]);
    db.sql
      .prepare(
        `INSERT INTO card_threads (plan_id, id, resolved, resolved_by, resolved_by_id, resolved_at, comments,
                                   created_at, created_by, updated_at, cards)
         VALUES ('P', 'th', 1, 'Was A Guest', ?, 5, ?, 1, '{}', 1, '[]')`,
      )
      .run(asGuest, thread);
    const guestCard = JSON.stringify({ id: asGuest, name: 'Was A Guest', color: '#2563eb' });
    const otherCard = JSON.stringify({ id: other, name: 'Other Guest', color: '#dc2626' });
    db.sql
      .prepare(
        `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by,
                            updated_by) VALUES ('P', 'a', 'task', 1, 'i', '{"owner":"guest_was"}', 1, 0, 0, ?, ?)`,
      )
      .run(guestCard, otherCard);

    // The account alone leaves the guest's entries as they are.
    expect(await anonymisePlan(db.env, 'P', 'user_closed')).toBe(0);
    expect(await anonymisePlan(db.env, 'P', 'user_closed', ['guest_was'])).toBe(5);

    const tab = JSON.parse(
      (db.sql.prepare(`SELECT data FROM tabs WHERE id = 't1'`).get() as { data: string }).data,
    ) as {
      elements: {
        commentThread: {
          comments: { authorId: string; authorName: string; reactions: { name: string }[] }[];
        };
      }[];
    };
    const comment = tab.elements[0]!.commentThread.comments[0]!;
    expect([comment.authorId, comment.authorName]).toEqual(['deleted', ANONYMISED_NAME]);
    expect(comment.reactions.map((r) => r.name)).toEqual([ANONYMISED_NAME, 'Other Guest']);
    const [home] = await listHomeThreads(db.env, 'P');
    expect(home).toMatchObject({ resolvedBy: ANONYMISED_NAME, resolvedById: 'deleted' });
    expect(home!.comments[0]!.reactions!.map((r) => r.name)).toEqual([ANONYMISED_NAME]);
    const [card] = await listItems(db.env, 'P');
    expect([card!.createdBy.name, card!.updatedBy.name]).toEqual([ANONYMISED_NAME, 'Other Guest']);
    expect(await anonymisePlan(db.env, 'P', 'user_closed', ['guest_was'])).toBe(0);
  });

  it('walks a big tab once, and skips one that never names the person', () => {
    const elements = Array.from({ length: 2000 }, (_, i) => ({
      id: `e${i}`,
      commentThread: {
        comments: [
          {
            id: `c${i}`,
            reactions: [{ emoji: 'heart', by: 'k', name: 'N', person: i === 7 ? 'gone' : 'x' }],
          },
        ],
      },
    }));
    const text = JSON.stringify({ elements });
    let out = anonymiseReactionsText(text, ['gone']);
    const cpu = cpuMsOf(() => {
      out = anonymiseReactionsText(text, ['gone']);
    });
    expect(out.changed).toBe(true);
    expect(cpu).toBeLessThan(cpuBudgetMs(100));
    expect(anonymiseReactionsText(text, ['nobody'])).toEqual({ value: text, changed: false });
    expect(anonymiseReactionsText('{not json gone', ['gone'])).toEqual({
      value: '{not json gone',
      changed: false,
    });
  });

  it('leaves comments text it cannot read as reactions as it is', () => {
    for (const text of [
      '{not json h1',
      '{"h1": 1}',
      '[{"id": "c", "text": "h1"}]',
      '[null, "h1"]',
    ]) {
      expect(anonymiseReactionsText(text, ['h1'])).toEqual({ value: text, changed: false });
    }
  });

  // docs/specs/026-plan/automations.md "Copies, exports and deletes": a rule's Made by and Edited by, the Audit
  // Trail's lines of a change they made, and their triggers still queued or waiting.
  it('names a closed account Deleted account in the rules, the Audit Trail and the waiting triggers', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    const gone = { id: await itemPersonId('user_gone'), name: 'Gone Person', color: '#2563eb' };
    const kept = { id: await itemPersonId('user_kept'), name: 'Kept Person', color: '#dc2626' };
    const accountOf = (by: object) => (by === gone ? 'user_gone' : 'user_kept');
    const rule = (id: string, made: object, edited: object) =>
      db.sql
        .prepare('INSERT INTO automation_rules (id, body, enabled, position) VALUES (?, ?, 1, 0)')
        .run(
          id,
          JSON.stringify({
            id,
            name: id,
            made: { by: made, at: 1, account: accountOf(made) },
            edited: { by: edited, at: 2, account: accountOf(edited) },
            replaced: { by: made, at: 1, account: accountOf(made) },
          }),
        );
    rule('r1', gone, kept);
    rule('r2', kept, gone);
    const run = (id: string, by: object) =>
      db.sql
        .prepare(
          "INSERT INTO automation_runs (id, rule_id, at, result, body) VALUES (?, 'r1', 1, 'done', ?)",
        )
        .run(
          id,
          JSON.stringify({
            id,
            steps: [
              { kind: 'trigger', text: `${(by as { name: string }).name} moved it`, by },
              { kind: 'action', ok: true, text: `Assign ${(by as { name: string }).name}` },
            ],
          }),
        );
    run('theirs', gone);
    run('others', kept);
    const event = JSON.stringify({ id: 'e', kind: 'moved', cardId: 'c', by: gone, at: 1 });
    db.sql.prepare('INSERT INTO automation_queue (event, at) VALUES (?, 1)').run(event);
    db.sql
      .prepare("INSERT INTO automation_waiting (id, rule_id, at, event) VALUES ('w', 'r1', 1, ?)")
      .run(event);

    await anonymisePlan(db.env, 'P', 'user_gone');

    const all = (q: string) => db.sql.prepare(q).all() as { body: string; event: string }[];
    const stamps = all('SELECT body FROM automation_rules ORDER BY id').map((r) => {
      const body = JSON.parse(r.body) as {
        made: { by: { name: string } };
        edited: { by: { name: string } };
      };
      return [body.made.by.name, body.edited.by.name];
    });
    expect(stamps).toEqual([
      [ANONYMISED_NAME, 'Kept Person'],
      ['Kept Person', ANONYMISED_NAME],
    ]);
    // Nor the account itself, which a step in another app would act as.
    const rules = all('SELECT body FROM automation_rules')
      .map((r) => r.body)
      .join();
    expect(rules).not.toContain('user_gone');
    expect(rules).toContain('"account":"user_kept"');
    const lines = all('SELECT body FROM automation_runs ORDER BY id').map((r) =>
      (JSON.parse(r.body) as { steps: { text: string }[] }).steps.map((l) => l.text),
    );
    expect(lines).toEqual([
      ['Kept Person moved it', 'Assign Kept Person'],
      [`${ANONYMISED_NAME} moved it`, `Assign ${ANONYMISED_NAME}`],
    ]);
    for (const q of ['SELECT event FROM automation_queue', 'SELECT event FROM automation_waiting'])
      expect((JSON.parse(all(q)[0]!.event) as { by: { name: string } }).by.name).toBe(
        ANONYMISED_NAME,
      );
    expect(JSON.stringify(all('SELECT * FROM automation_runs'))).not.toContain(gone.id);
    expect(await anonymisePlan(db.env, 'P', 'user_gone')).toBe(0);
  });

  // What the plan keeps of them by raw id, as the other apps' stores drop it (docs/specs/015-api/api.md "Owner-keyed
  // data"): their email claims and their place among the editors the plan has seen, the account's and a merged
  // guest's alike.
  it('drops a closed account’s email claims and its place among the plan’s known people', async () => {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at)
                 VALUES ('P', 'user_kept', 'Plan', 0, 1, 1)`);
    db.sql.exec(`
      INSERT INTO notify_claims (key, sender, at) VALUES ('a', 'user_gone', 1), ('b', 'guest_gone', 1),
                                                         ('c', 'user_kept', 1);
      INSERT INTO known_people (person_id, seen_at) VALUES ('user_gone', 1), ('guest_gone', 1), ('user_kept', 1);
    `);

    await anonymisePlan(db.env, 'P', 'user_gone', ['guest_gone']);

    expect(db.sql.prepare('SELECT sender FROM notify_claims').all()).toEqual([
      { sender: 'user_kept' },
    ]);
    expect(db.sql.prepare('SELECT person_id FROM known_people').all()).toEqual([
      { person_id: 'user_kept' },
    ]);
  });
});
