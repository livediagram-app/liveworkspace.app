import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormLinkResponse, FormRoundResponse } from '@liveplanner/api-schema';
import type { FormDefinition, FormQuestion } from '@liveplanner/forms';
import { presetSetup, type Item } from '@liveplanner/items';
import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { listItems } from '../db';
import * as formTab from '../forms/form-tab';
import { stubFormIndex } from '../forms/test-form-index';
import { writeAgentForm } from '../forms/agent-form-write';
import { exportPlanCopy, withoutRoundsData } from '../plan-room/plan-copy';
import { exportProjectFile, readProjectFile } from '../plan-room/project-file';
import { handleForms } from './forms';
import { handleProjects } from './projects';
import { makeTestRouteContext } from './test-route-context';

// Survey rounds on the api (docs/specs/030-forms/forms.md "Survey rounds"): who starts and renames one, which round a
// response lands in (a board's card, a sheet's row, one sent as a round starts), and what every other save keeps.

const SHEET = 'shtAAAAAA001';
let sql: SqliteD1;
let relayed: {
  op: { kind: string; patch?: { form?: FormDefinition }; formRounds?: true; formPatch?: object };
}[];

const NPS: FormQuestion = { id: 'q-nps', type: 'nps', prompt: 'How likely?' };
const NAME: FormQuestion = { id: 'q-name', type: 'short', prompt: 'Name', goesTo: { to: 'title' } };
const form = (extra: Partial<FormDefinition> = {}): FormDefinition => ({
  v: 1,
  heading: 'Pulse',
  sections: [{ id: 's-1', title: '', questions: [NAME, NPS] }],
  destination: { tabId: 'board', typeId: 'bug', status: 'new' },
  ...extra,
});
const toSheet = () => form({ destination: undefined, sheet: { tabId: 'stab', sheetId: SHEET } });

const writeForm = (f: FormDefinition, more: object = {}) =>
  void sql.sql
    .prepare(`UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = 'ftab'`)
    .run(JSON.stringify({ kind: 'form', elements: [], form: f, ...more }));
const storedTab = () => {
  const row = sql.sql.prepare(`SELECT data, rev FROM tabs WHERE id = 'ftab'`).get() as {
    data: string;
    rev: number;
  };
  return { ...(JSON.parse(row.data) as { form: FormDefinition }), rev: row.rev };
};
const stored = () => storedTab().form;

async function call<T = FormRoundResponse & { error?: string }>(
  method: string,
  path: string,
  opts: { code?: string; body?: unknown; owner?: string | null; headers?: object } = {},
) {
  const pending: Promise<unknown>[] = [];
  const ctx = makeTestRouteContext(method, `/api/projects/d1/tabs/ftab${path}`, {
    env: sql.env,
    owner: opts.owner === undefined ? (opts.code ? 'visitor' : 'owner') : opts.owner,
    headers: { ...(opts.code ? { 'X-Share-Code': opts.code } : {}), ...opts.headers },
    ...(opts.body === undefined ? {} : { body: opts.body }),
    waitUntil: (p) => void pending.push(p),
  });
  const res = await handleProjects(ctx);
  await Promise.all(pending);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}
const start = (after: number, name?: string, opts: { code?: string } = {}) =>
  call('POST', '/form-rounds', { ...opts, body: { after, ...(name ? { name } : {}) } });
const rename = (round: number, name: unknown, opts: { code?: string } = {}) =>
  call('PUT', '/form-rounds', { ...opts, body: { round, name } });

async function respond(code: string, name: string, more: object = {}) {
  const pending: Promise<unknown>[] = [];
  const res = await handleForms(
    makeTestRouteContext('POST', `/api/forms/${code}/responses`, {
      env: sql.env,
      owner: null,
      body: { answers: { 'q-name': name, 'q-nps': 9 }, ...more },
      headers: { 'CF-Connecting-IP': '203.0.113.9' },
      waitUntil: (p) => void pending.push(p),
    }),
  );
  await Promise.all(pending);
  return res.status;
}
const publish = async () => (await call<FormLinkResponse>('POST', '/form-link')).body.link!.code;
const roundOf = async (name: string) =>
  (await listItems(sql.env, 'd1')).find((i: Item) => i.fields['title'] === name)?.fields[
    'formRound'
  ];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  sql = sqliteD1(stubFormIndex().env);
  relayed = [];
  (sql.env as unknown as { PLAN_ROOM: unknown }).PLAN_ROOM = {
    idFromName: (n: string) => n,
    get: () => ({
      fetch: async (_url: string, init: RequestInit) => {
        relayed.push(sentJson(init) as (typeof relayed)[number]);
        return new Response(null, { status: 204 });
      },
    }),
  };
  sql.sql.exec(
    `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('d1', 'owner', 'Ops', 1, 1, 1)`,
  );
  const bug = {
    id: 'bug',
    label: 'Bug',
    newTitle: 'New bug',
    glyph: 'bug',
    color: '#0284c7',
    fields: ['title', 'status', 'description'],
    custom: [],
  };
  sql.sql
    .prepare(`UPDATE plan SET item_types = ? WHERE id = 'd1'`)
    .run(JSON.stringify({ version: 1, types: [bug] }));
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
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('ftab', 'Pulse', '{}', 1);
    INSERT INTO tabs (id, name, data, updated_at) VALUES ('stab', 'Responses', '{"kind":"sheet","elements":[]}', 1);
    INSERT INTO plan_tabs (plan_id, tab_id, order_index, added_at) VALUES ('d1', 'board', 0, 1), ('d1', 'ftab', 1, 1), ('d1', 'stab', 2, 1);
    INSERT INTO sheets (plan_id, id, tab_id, title, layout, rev, created_at, updated_at, updated_by)
      VALUES ('d1', '${SHEET}', 'stab', 'Responses', '{"rows":["ra01","ra02","ra03"],"cols":["ca01"]}', 0, 1, 1, '{}');
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('VIEW', 'd1', 'view', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, level, tab_id, created_at) VALUES ('PART', 'd1', 'view', 'participate', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('EDIT', 'd1', 'edit', NULL, 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('FORMEDIT', 'd1', 'edit', 'ftab', 1);
    INSERT INTO test_share_links (code, project_id, role, tab_id, created_at) VALUES ('BOARDEDIT', 'd1', 'edit', 'board', 1);
  `);
  writeForm(form());
});

describe('starting a round', () => {
  it('keeps the form link working, and new responses join the new round', async () => {
    const code = await publish();
    expect(await respond(code, 'Ada')).toBe(201);
    const made = await start(1, 'February');
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ round: 2, rev: storedTab().rev });
    expect(made.body.form).toEqual(stored());
    expect(stored().rounds).toMatchObject([
      { name: 'Round 1', startedAt: expect.any(Number) as number },
      { name: 'February', from: 1 },
    ]);
    expect(await respond(code, 'Bea')).toBe(201);
    const link = (await call<FormLinkResponse>('GET', '/form-link')).body;
    expect(link).toMatchObject({ link: { code, open: true }, responses: 2, received: 2 });
    // Ada's card is as it was: a response with no round is the first round's.
    expect(await roundOf('Ada')).toBeUndefined();
    expect(await roundOf('Bea')).toBe(2);
    const op = relayed.map((r) => r.op).find((o) => o.kind === 'tab-meta');
    expect(op?.patch?.form?.rounds).toHaveLength(2);
    // Marked, so an editor's undo snapshots take the rounds and keep their own form.
    expect(op?.formRounds).toBe(true);
    // And what changed, for one that takes that: the rounds, nothing else.
    expect(op?.formPatch).toEqual({ set: { rounds: stored().rounds } });
  });

  it('is an Editor’s of the whole plan, and so is renaming one', async () => {
    await publish();
    for (const code of ['VIEW', 'PART', 'FORMEDIT']) {
      expect((await start(1, undefined, { code })).status).toBe(403);
      expect((await rename(1, 'x', { code })).status).toBe(403);
    }
    expect((await start(1, undefined, { code: 'BOARDEDIT' })).status).toBe(404);
    expect((await call('POST', '/form-rounds', { owner: 'stranger', body: {} })).status).toBe(403);
    expect(stored().rounds).toBeUndefined();
    expect((await start(1, undefined, { code: 'EDIT' })).status).toBe(201);
    expect((await rename(1, 'January', { code: 'EDIT' })).status).toBe(200);
    // Everyone who can read the form can read its rounds, to compare them.
    for (const code of ['VIEW', 'PART']) {
      const tab = (await call<{ tab: { form: FormDefinition } }>('GET', '', { code })).body.tab;
      expect(tab.form.rounds!.map((r) => r.name)).toEqual(['January', 'Round 2']);
    }
  });

  it('starts one round when two people press at once', async () => {
    await publish();
    const both = await Promise.all([start(1, 'A'), start(1, 'B')]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(both.find((r) => r.status === 409)!.body).toEqual({ error: 'round_changed', round: 2 });
    expect(stored().rounds).toHaveLength(2);
  });

  it('refuses what cannot start one, saying why', async () => {
    expect((await start(1)).body).toEqual({ error: 'form_not_published' });
    await publish();
    expect((await call('POST', '/form-rounds', { body: {} })).body).toEqual({
      error: 'invalid_round',
    });
    const named = (name: unknown) => call('POST', '/form-rounds', { body: { after: 1, name } });
    expect((await named(5)).body).toEqual({ error: 'invalid_name' });
    expect((await named(' ')).status).toBe(400);
    expect((await named('round 1')).body).toEqual({ error: 'round_name_taken' });
    expect((await call('GET', '/form-rounds')).status).toBe(405);
    expect((await call('POST', '/form-rounds', { owner: null, body: {} })).status).toBe(400);
    const many = Array.from({ length: 120 }, (_, i) => ({ name: `R${i}` }));
    writeForm({ ...form(), rounds: many });
    expect((await start(120)).body).toEqual({ error: 'rounds_full' });
    writeForm(form(), { locked: true });
    expect((await start(1)).body).toEqual({ error: 'tab_locked' });
    sql.sql.exec(`UPDATE tabs SET data = '{"elements":[]}', rev = rev + 1 WHERE id = 'ftab'`);
    expect((await start(1)).status).toBe(404);
  });

  it('works on a closed form, whose questions are being put right', async () => {
    await publish();
    await call('PUT', '/form-link', { body: { open: false } });
    expect((await start(1)).status).toBe(201);
  });
});

describe('renaming a round', () => {
  it('changes the name alone, and refuses one that is taken, empty or of no round', async () => {
    await publish();
    await start(1);
    const before = stored().rounds!;
    expect((await rename(2, ' March ')).body).toMatchObject({ round: 2 });
    expect(stored().rounds).toEqual([before[0], { ...before[1], name: 'March' }]);
    expect((await rename(1, 'march')).body).toEqual({ error: 'round_name_taken' });
    expect((await rename(2, 'MARCH')).status).toBe(200);
    expect((await rename(2, '')).body).toEqual({ error: 'invalid_name' });
    expect((await rename(2, 5)).status).toBe(400);
    expect((await rename(0, 'x')).body).toEqual({ error: 'invalid_round' });
    expect((await rename(9, 'x')).body).toEqual({ error: 'round_not_found' });
  });
});

describe('a response sent while a round starts', () => {
  // The round starts after the response has read the form, before it is written.
  const startMidway = () => {
    const real = formTab.readFormTab;
    let reads = 0;
    vi.spyOn(formTab, 'readFormTab').mockImplementation(async (...args) => {
      const found = await real(...args);
      reads += 1;
      if (reads === 1) expect((await start(1)).status).toBe(201);
      return found;
    });
  };

  it('is one card, in the round the plan is in as it is written', async () => {
    const code = await publish();
    startMidway();
    expect(await respond(code, 'Ada', { sendId: 's1' })).toBe(201);
    expect(await roundOf('Ada')).toBe(2);
    expect(await listItems(sql.env, 'd1')).toHaveLength(1);
    // Sent again, it is the one already taken, in no second round.
    await start(2);
    expect(await respond(code, 'Ada', { sendId: 's1' })).toBe(201);
    expect(await listItems(sql.env, 'd1')).toHaveLength(1);
  });

  it('never says which round it is in: the browser’s word is ignored', async () => {
    const code = await publish();
    await start(1);
    expect(await respond(code, 'Ada', { round: 1, formRound: 1 })).toBe(201);
    expect(await roundOf('Ada')).toBe(2);
  });

  it('lands in one round each when many race a start', async () => {
    const code = await publish();
    const names = Array.from({ length: 12 }, (_, i) => `P${i}`);
    const all = names.map((n) => respond(code, n));
    const started = start(1);
    expect(await Promise.all(all)).toEqual(names.map(() => 201));
    expect((await started).status).toBe(201);
    const rounds = await Promise.all(names.map(roundOf));
    expect(rounds.every((r) => r === undefined || r === 2)).toBe(true);
    expect(await listItems(sql.env, 'd1')).toHaveLength(12);
  });

  it('is one row, in the round the plan is in as it is written', async () => {
    writeForm(toSheet());
    const code = await publish();
    startMidway();
    expect(await respond(code, 'Ada')).toBe(201);
    expect(rowOf('Ada')).toEqual({ '#': 1, Round: 2 });
  });
});

type Cell = { row_id: string; col_id: string; input: { s?: string; n?: number } };
const cells = () =>
  (
    sql.sql
      .prepare('SELECT row_id, col_id, input FROM sheet_cells WHERE input IS NOT NULL')
      .all() as {
      row_id: string;
      col_id: string;
      input: string;
    }[]
  ).map((c): Cell => ({ ...c, input: JSON.parse(c.input) as Cell['input'] }));
// A response's number and round, by the headings its row's cells sit under.
function rowOf(name: string) {
  const all = cells();
  const row = all.find((c) => c.input.s === name)!.row_id;
  const under = (header: string) => {
    const col = all.filter((c) => c.input.s === header).at(-1)?.col_id;
    return all.find((c) => c.row_id === row && c.col_id === col)?.input.n;
  };
  return { '#': under('#'), Round: under('Round') };
}

describe('a sheet form', () => {
  it('gets a Round column as its first round starts, earlier rows left as they are', async () => {
    writeForm(toSheet());
    const code = await publish();
    await respond(code, 'Ada');
    expect(cells().some((c) => c.input.s === 'Round')).toBe(false);
    const before = cells();
    await start(1);
    expect(cells()).toEqual([...before, expect.objectContaining({ input: { s: 'Round' } })]);
    const column = stored().sheet!.columns!['round'];
    expect(cells().find((c) => c.input.s === 'Round')!.col_id).toBe(column);
    await respond(code, 'Bea');
    expect([rowOf('Ada'), rowOf('Bea')]).toEqual([
      { '#': 1, Round: undefined },
      { '#': 2, Round: 2 },
    ]);
    // The next start has its column already.
    const columns = cells().filter((c) => c.input.s === 'Round').length;
    await start(2);
    expect(cells().filter((c) => c.input.s === 'Round')).toHaveLength(columns);
    expect(stored().sheet!.columns!['round']).toBe(column);
  });

  it('leaves a column a person called Round alone', async () => {
    writeForm(toSheet());
    sql.sql.exec(
      `INSERT INTO sheet_cells (plan_id, sheet_id, row_id, col_id, input) VALUES ('d1', '${SHEET}', 'ra01', 'ca01', '{"s":"Round"}')`,
    );
    const code = await publish();
    await start(1);
    expect(stored().sheet!.columns!['round']).not.toBe('ca01');
    await respond(code, 'Ada');
    expect(cells().filter((c) => c.col_id === 'ca01')).toHaveLength(1);
    expect(rowOf('Ada').Round).toBe(2);
  });

  it('starts the round even when its sheet cannot take the column now', async () => {
    writeForm(toSheet());
    await publish();
    sql.sql.exec(`DELETE FROM sheets`);
    expect((await start(1)).status).toBe(201);
    expect(stored().sheet!.columns).toBeUndefined();
  });
});

describe('every other save keeps the form’s rounds', () => {
  // A client from before rounds: it reads the form without them, and saves it so.
  const old = (f: FormDefinition): FormDefinition => {
    const { rounds: _n, reworded: _r, ...rest } = f;
    return rest;
  };
  const save = (f: FormDefinition) =>
    call('PUT', '', { body: { id: 'ftab', name: f.heading, kind: 'form', elements: [], form: f } });

  it('an older tab’s, an undo’s, and one that made up its own', async () => {
    await publish();
    await start(1, 'February');
    const { rounds } = stored();
    expect((await save(old({ ...stored(), description: 'Hi' }))).status).toBe(200);
    expect(stored()).toMatchObject({ description: 'Hi', rounds });
    await save({ ...stored(), rounds: [{ name: 'Mine' }, { name: 'All mine' }] });
    expect(stored().rounds).toEqual(rounds);
  });

  it('an older tab’s sheet columns, without the one it does not know', async () => {
    writeForm(toSheet());
    await publish();
    await start(1);
    const column = stored().sheet!.columns!['round'];
    const columns = { '#': 'ca01' };
    await save(old({ ...stored(), sheet: { ...stored().sheet!, columns } }));
    expect(stored().sheet!.columns).toEqual({ '#': 'ca01', round: column });
  });

  it('an older CLI’s, whose settings change to a live form is still taken', async () => {
    await publish();
    await start(1);
    const { rounds } = stored();
    const sent = old({ ...stored(), confirmation: 'Ta' });
    const res = await writeAgentForm(sql.env, 'd1', 'ftab', { form: sent, format: 12 });
    expect(res.status).toBe(200);
    expect(stored()).toMatchObject({ confirmation: 'Ta', rounds });
  });

  it('notes a question reworded after the round’s answers, so the next start knows what it asked', async () => {
    const reworded = (f: FormDefinition): FormDefinition => ({
      ...f,
      sections: [{ ...f.sections[0]!, questions: [NAME, { ...NPS, prompt: 'How happy?' }] }],
    });
    const code = await publish();
    // With no answers yet there is nobody it was asked of.
    await save(reworded(stored()));
    expect(stored().reworded).toBeUndefined();
    await save(form());
    await respond(code, 'Ada');
    await save(reworded(stored()));
    expect(stored().reworded).toMatchObject({ 'q-nps': { q: { prompt: 'How likely?' }, at: 1 } });
    // Put back before anyone else answered, it was never reworded.
    await save(old(form()));
    expect(stored().reworded).toBeUndefined();
    await save(reworded(stored()));
    await start(1);
    expect(stored().rounds![0]!.asked!['q-nps']!.prompt).toBe('How likely?');
    expect(stored().reworded).toBeUndefined();
  });

  it('a tab with no form in it saves as it always has', async () => {
    writeForm(form());
    const res = await call('PUT', '', {
      body: { id: 'ftab', name: 'Pulse', kind: 'form', elements: [], form: null },
    });
    expect(res.status).toBe(200);
  });
});

describe('a card keeps its round', () => {
  it('moved to another column, and edited', async () => {
    const code = await publish();
    await start(1);
    await respond(code, 'Ada');
    const [item] = await listItems(sql.env, 'd1');
    const patch = async (path: string, method: string, body: object) =>
      (
        await handleProjects(
          makeTestRouteContext(method, `/api/projects/d1/items/${item!.id}${path}`, {
            env: sql.env,
            owner: 'owner',
            body,
          }),
        )
      ).status;
    expect(await patch('', 'POST', { set: { title: 'Ada L' } })).toBe(200);
    expect(await patch('/move', 'POST', { place: { status: 'done' } })).toBe(200);
    expect(await roundOf('Ada L')).toBe(2);
  });
});

describe('a copy starts in no rounds', () => {
  it('of the plan', async () => {
    await publish();
    await start(1);
    const copy = await exportPlanCopy(sql.env, 'd1', null, null);
    const data = copy!.tabs.map((t) => JSON.parse(t.data) as { form?: FormDefinition });
    const copied = data.find((d) => d.form)!.form!;
    expect(copied.heading).toBe('Pulse');
    expect(copied.rounds).toBeUndefined();
    // The plan's own is untouched.
    expect(stored().rounds).toHaveLength(2);
  });

  it('of the plan’s file, while a snapshot of the plan reads them back', async () => {
    await publish();
    await start(1);
    const file = await exportProjectFile(sql.env, 'd1', null);
    if (file.status !== 'ok') throw new Error(file.status);
    const text = String(file.body);
    const roundsIn = (keepIds: boolean) => {
      const read = readProjectFile(text, 1, { keepIds });
      if (!read.ok) throw new Error(read.failure);
      return read.content.copy.tabs
        .map((t) => (JSON.parse(t.data) as { form?: FormDefinition }).form)
        .find(Boolean)!.rounds?.length;
    };
    expect([roundsIn(false), roundsIn(true)]).toEqual([undefined, 2]);
  });

  it('and data that is no form is copied as it is', () => {
    for (const data of ['{"rounds":1}', '{"rounds"', '{"elements":[]}'])
      expect(withoutRoundsData(data)).toBe(data);
  });
});
