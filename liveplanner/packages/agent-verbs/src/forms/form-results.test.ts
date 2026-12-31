import { beforeEach, describe, expect, it } from 'vitest';
import {
  renameRound,
  responseCard,
  startRound,
  type AnswerValue,
  type FormDefinition,
} from '@liveplanner/forms';
import type { Item } from '@liveplanner/items';
import { fakeApi } from '../testing/fake-api';
import { formPlan, formTabBody } from '../testing/forms';
import { changeFormRounds, readFormResults, type FormResults } from './form-results';

// The results an agent reads and the rounds it starts (docs/specs/030-forms/forms.md "Agents", "Survey rounds").

const plan = formPlan();
const TASK = plan.types.find((t) => t.id === 'bug') ?? plan.types[0]!;
const FORM: FormDefinition = {
  v: 1,
  heading: 'Pulse',
  sections: [
    {
      id: 's-1',
      title: '',
      questions: [
        { id: 'nps', type: 'nps', prompt: 'How likely?' },
        { id: 'stars', type: 'rating', prompt: 'Stars', scale: 3, style: 'stars' },
        { id: 'age', type: 'number', prompt: 'Age' },
        { id: 'best', type: 'single', prompt: 'Best', options: ['Red', 'Blue'] },
        { id: 'why', type: 'short', prompt: 'Why' },
      ],
    },
  ],
  destination: { tabId: 'board', typeId: TASK.id, status: 'new' },
};
const JAN = Date.UTC(2027, 0, 4);
const TWO = startRound(FORM, { now: JAN, since: 1000, received: 2, name: 'February' });
const SHEET = 'shtAAAAAA001';

let world: {
  form: FormDefinition;
  items: Item[];
  sheets: unknown[];
  published: boolean;
  refuse: { status: number; error: string } | null;
  writes: { method: string; body: unknown; client: string | null }[];
};

const api = () =>
  fakeApi({
    '/projects/doc/plan': plan,
    '/projects/doc/tabs/form': () => Response.json({ tab: formTabBody(world.form) }),
    '/projects/doc/tabs/form/form-link': () =>
      Response.json({
        link: world.published ? { code: 'C', open: true, createdAt: 1 } : null,
        responses: 0,
        unseen: 0,
        suspendedAt: null,
        canPublish: true,
      }),
    '/projects/doc/items': () => Response.json({ items: world.items }),
    '/projects/doc/sheets': () => Response.json({ sheets: world.sheets }),
    '/projects/doc/tabs/form/form-rounds': async (r: Request) => {
      const body = (await r.json()) as { name?: string; round?: number };
      world.writes.push({ method: r.method, body, client: r.headers.get('X-Liveplanner-Client') });
      if (world.refuse)
        return Response.json({ error: world.refuse.error }, { status: world.refuse.status });
      world.form =
        r.method === 'POST'
          ? startRound(world.form, {
              now: JAN,
              received: 9,
              ...(body.name ? { name: body.name } : {}),
            })
          : renameRound(world.form, body.round!, body.name!);
      return Response.json({
        form: world.form,
        round: body.round ?? world.form.rounds!.length,
        rev: 2,
      });
    },
  });

const respond = (n: number, form: FormDefinition, answers: Record<string, AnswerValue>) =>
  world.items.push({
    id: `i${n}`,
    ...responseCard(form, 'form', new Map(Object.entries(answers)), TASK, n),
  } as Item);
const read = async (round?: number | string) => {
  const out = await readFormResults(api(), 'doc', undefined, round);
  if (!out.ok) throw new Error(out.message);
  return out;
};
const question = (r: FormResults, id: string) => r.questions.find((q) => q.id === id)!;

beforeEach(() => {
  world = { form: FORM, items: [], sheets: [], published: true, refuse: null, writes: [] };
});

describe('reading results', () => {
  it('sums up a form in no rounds as its one pile', async () => {
    respond(1, FORM, { nps: 10, stars: 3, age: 30, best: 'Red', why: 'Fast' });
    respond(2, FORM, { nps: 10 });
    const out = await read();
    expect(out).toMatchObject({ rounds: [], round: null, responses: 2, heading: 'Pulse' });
    expect(out).not.toHaveProperty('comparedWith');
    expect(question(out, 'nps')).toEqual({
      id: 'nps',
      prompt: 'How likely?',
      type: 'nps',
      answered: 2,
      nps: { score: 100, promoters: '100%', passives: '0%', detractors: '0%' },
    });
    expect(question(out, 'stars')).toMatchObject({
      average: 3,
      options: [
        { option: '1', count: 0, share: '0%' },
        { option: '2' },
        { option: '3', count: 1, share: '100%' },
      ],
    });
    expect(question(out, 'age')).toMatchObject({ average: 30, lowest: 30, highest: 30 });
    expect(question(out, 'best').options![0]).toEqual({ option: 'Red', count: 1, share: '100%' });
    expect(question(out, 'why').newest).toEqual(['Fast']);
  });

  it('reads the current round, with what changed since the one before', async () => {
    respond(1, FORM, { nps: 10 });
    respond(2, FORM, { nps: 0 });
    world.form = TWO;
    respond(3, TWO, { nps: 10 });
    const out = await read();
    expect(out).toMatchObject({ round: 'February', comparedWith: 'Round 1', responses: 1 });
    expect(out.rounds).toEqual([
      {
        number: 1,
        name: 'Round 1',
        startedAt: '1970-01-01T00:00:01.000Z',
        endedAt: '2027-01-04T00:00:00.000Z',
        responses: 2,
      },
      {
        number: 2,
        name: 'February',
        startedAt: '2027-01-04T00:00:00.000Z',
        responses: 1,
        current: true,
      },
    ]);
    expect(question(out, 'nps').change).toEqual({
      comparable: true,
      text: 'Up 100, from 0 to 100',
      note: '2 answers in Round 1, 1 in February. With so few, one answer can move this a lot.',
      from: 0,
      to: 100,
      by: 100,
      answers: { before: 2, now: 1 },
    });
    expect(question(out, 'age')).toMatchObject({ average: null, change: { comparable: false } });
  });

  it('reads a round by number or name, or every one together', async () => {
    respond(1, FORM, { nps: 10 });
    respond(2, TWO, { nps: 0 });
    world.form = {
      ...TWO,
      rounds: [{ ...TWO.rounds![0]!, startedAt: undefined }, TWO.rounds![1]!],
    };
    for (const ref of [1, 'round 1']) {
      const first = await read(ref);
      expect(first).toMatchObject({ round: 'Round 1', responses: 1 });
      expect(first.rounds[0]).not.toHaveProperty('startedAt');
      expect(question(first, 'nps')).not.toHaveProperty('change');
    }
    world.form = {
      ...TWO,
      sections: [
        { ...FORM.sections[0]!, questions: [{ id: 'nps', type: 'nps', prompt: 'How happy?' }] },
      ],
    };
    const all = await read(' ALL ');
    expect(all).toMatchObject({ round: 'all', responses: 2 });
    expect(question(all, 'nps').askedOtherwise).toBe(true);
    expect(question(await read('current'), 'nps').change).toEqual({
      comparable: false,
      text: 'Can’t Be Compared',
      note: 'Changed since Round 1.',
    });
  });

  it('refuses a round there is none of, naming the ones there are', async () => {
    expect(await readFormResults(api(), 'doc', undefined, 'March')).toMatchObject({
      code: 'round_unknown',
      message: 'No round "March". Rounds: "Round 1" (or current, all).',
    });
    world.form = TWO;
    expect(await readFormResults(api(), 'doc', undefined, 7)).toMatchObject({
      message: 'No round 7. Rounds: "Round 1", "February" (or current, all).',
    });
    expect(await readFormResults(api(), 'doc', 'Nope')).toMatchObject({ ok: false });
  });

  it('reads a sheet form’s rows by their headings, and one whose sheet is gone as none', async () => {
    const cell = (r: string, c: string, i: object) => ({ r, c, i });
    world.sheets = [
      {
        id: SHEET,
        tabId: 's',
        title: 'Responses',
        layout: { rows: ['r001', 'r002', 'r003', 'r004'], cols: ['c001', 'c002', 'c003'] },
        cells: [
          cell('r001', 'c001', { s: '#' }),
          cell('r001', 'c002', { s: 'How likely?' }),
          cell('r001', 'c003', { s: 'Round' }),
          cell('r002', 'c001', { n: 1 }),
          cell('r002', 'c002', { n: 10 }),
          cell('r003', 'c001', { n: 2 }),
          cell('r003', 'c002', { n: 0 }),
          cell('r003', 'c003', { n: 2 }),
          cell('r004', 'c001', { n: 3 }),
          cell('r004', 'c003', { s: 'later' }),
        ],
        rev: 1,
        createdAt: 1,
        updatedAt: 1,
        updatedBy: { id: 'a', name: 'A', color: '#000000' },
      },
    ];
    world.form = { ...TWO, sheet: { tabId: 's', sheetId: SHEET } };
    const out = await read();
    expect(out).toMatchObject({ responses: 1, unplaced: 1 });
    expect(question(out, 'nps').change!.text).toBe('Down 200, from 100 to −100');
    world.sheets = [];
    expect((await read()).responses).toBe(0);
  });
});

describe('starting and renaming a round', () => {
  const change = (input: Parameters<typeof changeFormRounds>[3], tab?: string) =>
    changeFormRounds(api(), 'doc', tab, input, 'cli');

  it('starts one after the round it read, and answers its results', async () => {
    expect(await change({ action: 'start' })).toMatchObject({
      ok: true,
      round: 'Round 2',
      lines: ['started "Round 2": responses from now on join it, at the same form link'],
    });
    expect(await change({ action: 'start', name: 'March' })).toMatchObject({ round: 'March' });
    expect(world.writes).toMatchObject([
      { method: 'POST', body: { after: 1 } },
      { method: 'POST', body: { after: 2, name: 'March' } },
    ]);
  });

  it('renames one by number or name', async () => {
    world.form = TWO;
    expect(await change({ action: 'rename', round: 'february', name: 'Winter' })).toMatchObject({
      round: 'Winter',
      lines: ['renamed "February" to "Winter"'],
    });
    expect(world.writes).toMatchObject([{ method: 'PUT', body: { round: 2, name: 'Winter' } }]);
  });

  it('refuses before writing anything what it can tell', async () => {
    const code = async (input: Parameters<typeof changeFormRounds>[3], tab?: string) => {
      const out = await change(input, tab);
      return out.ok ? 'ok' : out.code;
    };
    expect(await code({ action: 'rename', round: 1, name: 'x' })).toBe('no_rounds');
    expect(await code({ action: 'start', name: 'round 1' })).toBe('round_name_taken');
    world.form = TWO;
    expect(await code({ action: 'rename', name: 'x' })).toBe('round_unknown');
    expect(await code({ action: 'rename', round: 1 })).toBe('round_name_empty');
    expect(await code({ action: 'rename', round: 1, name: 'february' })).toBe('round_name_taken');
    world.published = false;
    expect(await code({ action: 'start' })).toBe('form_not_published');
    expect(await code({ action: 'start' }, 'Nope')).toBe('form_tab_unknown');
    expect(world.writes).toEqual([]);
  });

  it('says a Viewer’s or a Participant’s refusal, and a race it lost, in words', async () => {
    world.refuse = { status: 403, error: 'forbidden' };
    expect(await change({ action: 'start' })).toMatchObject({ ok: false });
    world.refuse = { status: 409, error: 'round_changed' };
    expect(await change({ action: 'start' })).toMatchObject({
      code: 'round_changed',
      message: expect.stringMatching(/someone else has just started a round/) as string,
    });
  });
});
