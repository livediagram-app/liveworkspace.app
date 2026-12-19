import { beforeEach, describe, expect, it } from 'vitest';
import type { FormLinkResponse } from '@liveplanner/api-schema';
import { FROM_FORM_FIELD, type FormDefinition } from '@liveplanner/forms';
import { ITEMS_MAX, presetSetup } from '@liveplanner/items';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { listItems } from '../db';
import { makeTestRouteContext } from '../routes/test-route-context';
import { handleProjects } from '../routes/projects';
import { handleForms } from '../routes/forms';
import { stubFormIndex } from './test-form-index';
import { HELD_CARDS_SQL, heldResponseCount } from './response-count';

// A form's response count (docs/specs/030-forms/forms.md "The response count", Work Tracker 1912): the responses the
// plan still holds, its cards outside the Trash and its sheet's rows, never how many it received. A delete lowers it,
// a restore raises it, a card from elsewhere never moves it; the Response Limit and "new" keep counting received.

let sql: SqliteD1;
const SHEET = 'shtAAAAAA001';

const form = (extra: Partial<FormDefinition> = {}): FormDefinition => ({
  v: 1,
  heading: 'Bug Report',
  sections: [
    {
      id: 's-1',
      title: '',
      questions: [
        { id: 'q-sum', type: 'short', prompt: 'Summary', required: true, goesTo: { to: 'title' } },
      ],
    },
  ],
  destination: { tabId: 'board', typeId: 'bug', status: 'new' },
  ...extra,
});

function writeForm(f: FormDefinition) {
  sql.sql
    .prepare(`UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 'ftab'`)
    .run(JSON.stringify({ kind: 'form', elements: [], form: f }));
}

async function link(method = 'GET', path = 'form-link') {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/d1/tabs/ftab/${path}`, {
    env: sql.env,
    owner: 'owner',
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  return res.json<FormLinkResponse>();
}

async function respond(code: string, summary: string) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext('POST', `/api/forms/${code}/responses`, {
    env: sql.env,
    owner: null,
    body: { answers: { 'q-sum': summary } },
    headers: { 'CF-Connecting-IP': '203.0.113.9' },
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleForms(ctx);
  await Promise.all(pending);
  expect(res.status).toBe(201);
}

const cards = () => listItems(sql.env, 'd1');
const cardFrom = async (number: number) =>
  (await cards()).find((c) => c.fields[FROM_FORM_FIELD] === `ftab:${number}`)!;
const setFields = (id: string, fields: Record<string, unknown>) =>
  sql.sql
    .prepare(`UPDATE items SET fields = ? WHERE plan_id = 'd1' AND id = ?`)
    .run(JSON.stringify(fields), id);

beforeEach(() => {
  const index = stubFormIndex();
  sql = sqliteD1(index.env);
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({ fetch: async () => new Response(null, { status: 204 }) }),
  };
  const catalogue = {
    version: 1,
    types: [
      {
        id: 'bug',
        label: 'Bug',
        newTitle: 'New bug',
        glyph: 'bug',
        color: '#0284c7',
        fields: ['title', 'status', 'description'],
      },
    ],
  };
  sql.sql
    .prepare(
      `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Ops', 1, 1, 1)`,
    )
    .run();
  sql.sql.prepare(`UPDATE plan SET item_types = ? WHERE id = 'd1'`).run(JSON.stringify(catalogue));
  const board = {
    id: 'b1',
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 800,
    height: 500,
    planBoard: presetSetup('bug-triage'),
  };
  sql.sql
    .prepare(`INSERT INTO tabs (id, name, data, updated_at) VALUES ('board', 'Bugs', ?, 1)`)
    .run(JSON.stringify({ kind: 'board', elements: [board] }));
  sql.sql.exec(`
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('ftab', 'Bug Report', '{}', 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'board', 0, 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'ftab', 1, 1);
  `);
  writeForm(form());
});

describe('a board form’s count', () => {
  it('drops when a response card is trashed or deleted, rises on restore, and ignores other cards', async () => {
    const { link: made } = await link('POST');
    for (const s of ['One', 'Two', 'Three']) await respond(made!.code, s);
    expect(await link()).toMatchObject({ responses: 3, received: 3, unseen: 3 });

    // Response #1's card deleted for good (the owner's report: three answered, two cards left, the count said 3).
    sql.sql
      .prepare(`DELETE FROM items WHERE plan_id = 'd1' AND id = ?`)
      .run((await cardFrom(1)).id);
    expect(await link()).toMatchObject({ responses: 2, received: 3, unseen: 2 });

    // Response #2's card to the Trash, then back.
    const two = await cardFrom(2);
    setFields(two.id, { ...two.fields, status: 'trash', trashedFrom: 'new' });
    expect((await link()).responses).toBe(1);
    setFields(two.id, { ...two.fields, status: 'new' });
    expect((await link()).responses).toBe(2);

    // Moved to another column, or carried by a card of another type: still this form's.
    const three = await cardFrom(3);
    setFields(three.id, { ...three.fields, status: 'done' });
    expect((await link()).responses).toBe(2);

    // A card that came from no form, or another form, never moves it: nor does one deleted.
    sql.sql
      .prepare(
        `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
         VALUES ('d1', 'other', 'bug', 99, 'z', ?, 1, 1, 1, '{}', '{}')`,
      )
      .run(JSON.stringify({ title: 'Mine', [FROM_FORM_FIELD]: 'ftab2:1' }));
    expect((await link()).responses).toBe(2);
    sql.sql.prepare(`DELETE FROM items WHERE id = 'other'`).run();
    expect((await link()).responses).toBe(2);

    // The reader has seen them all: none new, and a delete never makes one new.
    expect((await link('POST', 'form-seen')).unseen).toBe(0);
  });

  it('keeps the Response Limit on responses received, so a delete never reopens a full form', async () => {
    writeForm(form({ limit: 2 }));
    const { link: made } = await link('POST');
    await respond(made!.code, 'One');
    await respond(made!.code, 'Two');
    sql.sql
      .prepare(`DELETE FROM items WHERE plan_id = 'd1' AND id = ?`)
      .run((await cardFrom(1)).id);
    expect(await link()).toMatchObject({ responses: 1, received: 2 });
    const pending: Promise<unknown>[] = [];
    const res = await handleForms(
      makeTestRouteContext('POST', `/api/forms/${made!.code}/responses`, {
        env: sql.env,
        owner: null,
        body: { answers: { 'q-sum': 'Three' } },
        headers: { 'CF-Connecting-IP': '203.0.113.9' },
        waitUntil: (p) => void pending.push(p),
      }),
    );
    expect(res.status).not.toBe(201);
  });

  it('reads 0 for a form never published or with no cards', async () => {
    expect(await link()).toMatchObject({ responses: 0, received: 0, unseen: 0 });
    expect(await heldResponseCount(sql.env, 'd1', 'ftab', null)).toBe(0);
  });

  // Worked out on every read of the link (the status bar reads it every 30 s): one pass over a full plan's cards.
  it('stays cheap on a full plan (ITEMS_MAX cards)', { timeout: 30_000 }, async () => {
    const insert = sql.sql.prepare(
      `INSERT INTO items (plan_id, id, type, item_key, rank, fields, rev, created_at, updated_at, created_by, updated_by)
       VALUES ('d1', ?, 'bug', ?, 'a', ?, 1, 1, 1, '{}', '{}')`,
    );
    const filler = 'x'.repeat(400);
    for (let i = 0; i < ITEMS_MAX; i++)
      insert.run(
        `c${i}`,
        i + 1,
        JSON.stringify({
          title: `Card ${i}`,
          description: filler,
          ...(i % 2 === 0 ? { [FROM_FORM_FIELD]: `ftab:${i}` } : {}),
          ...(i % 10 === 0 ? { status: 'trash' } : {}),
        }),
      );
    expect(await heldResponseCount(sql.env, 'd1', 'ftab', form())).toBe(
      ITEMS_MAX / 2 - ITEMS_MAX / 10,
    );
    // The query heldResponseCount runs for the cards, timed synchronously.
    const query = sql.sql.prepare(HELD_CARDS_SQL);
    const runs = 5;
    const cost = cpuMsOf(() => {
      for (let i = 0; i < runs; i++) query.get('d1', 'ftab');
    });
    expect(cost / runs).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('a sheet form’s count', () => {
  const seedSheet = () => {
    sql.sql.exec(`
      INSERT INTO tabs (id, name, data, updated_at, element_count, rev) VALUES ('stab', 'Responses', '{}', 1, 0, 0);
      INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'stab', 2, 1);
    `);
    sql.sql
      .prepare(
        `INSERT INTO sheets (plan_id, id, tab_id, title, layout, rev, created_at, updated_at, updated_by)
         VALUES ('d1', ?, 'stab', 'Responses', '{"rows":["ra01","ra02","ra03"],"cols":["ca01","ca02"]}', 0, 1, 1, '{}')`,
      )
      .run(SHEET);
  };
  const numberCells = () =>
    sql.sql
      .prepare(
        `SELECT row_id, col_id FROM sheet_cells WHERE sheet_id = ? AND json_type(input, '$.n') IS NOT NULL`,
      )
      .all(SHEET) as { row_id: string; col_id: string }[];

  it('counts the rows whose # holds a response number, and drops when one is deleted', async () => {
    seedSheet();
    writeForm(form({ destination: undefined, sheet: { tabId: 'stab', sheetId: SHEET } }));
    const { link: made } = await link('POST');
    for (const s of ['One', 'Two', 'Three']) await respond(made!.code, s);
    expect(await link()).toMatchObject({ responses: 3, received: 3 });
    // A row deleted (its cells go with it, as the sheet store's deleteRows does).
    const [first] = numberCells();
    sql.sql
      .prepare(`DELETE FROM sheet_cells WHERE sheet_id = ? AND row_id = ?`)
      .run(SHEET, first!.row_id);
    expect((await link()).responses).toBe(2);
    // A total under them (a formula) or a word in the # column is not a response.
    sql.sql
      .prepare(
        `INSERT INTO sheet_cells (plan_id, sheet_id, row_id, col_id, input) VALUES ('d1', ?, 'rz99', ?, ?)`,
      )
      .run(SHEET, first!.col_id, JSON.stringify({ s: 'Preview' }));
    sql.sql
      .prepare(
        `INSERT INTO sheet_cells (plan_id, sheet_id, row_id, col_id, input) VALUES ('d1', ?, 'rz98', ?, ?)`,
      )
      .run(SHEET, first!.col_id, JSON.stringify({ f: { t: 'COUNT(A2:A4)', r: [] } }));
    expect((await link()).responses).toBe(2);
  });

  it('counts no rows for a sheet that is gone', async () => {
    seedSheet();
    const f = form({ destination: undefined, sheet: { tabId: 'stab', sheetId: SHEET } });
    expect(await heldResponseCount(sql.env, 'd1', 'ftab', f)).toBe(0);
    sql.sql.prepare(`DELETE FROM sheets WHERE id = ?`).run(SHEET);
    expect(await heldResponseCount(sql.env, 'd1', 'ftab', f)).toBe(0);
  });
});
