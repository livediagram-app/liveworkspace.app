import { describe, expect, it } from 'vitest';
import { byNewest, finishedCatchups, readRecord, RECORD_KINDS, themeCounts } from './records';

const catchup = {
  kind: 'catchup',
  date: '2026-12-31',
  time: '10:30',
  minutes: 45,
  draft: false,
  sentiment: 'good',
  headline: 'Settled in',
  themes: ['Staff Path'],
  parts: [{ id: 'p1', heading: 'Plan', text: 'Dates', shared: true }],
  actions: [{ id: 'a1', text: 'Agree dates', due: '2027-01-12', doneOn: null, assignee: null }],
};
const ok = (value: unknown) => {
  const read = readRecord(value);
  if (!read.ok) throw new Error(read.why);
  return read.record;
};
const why = (over: object, base: object = catchup) => {
  const read = readRecord({ ...base, ...over });
  return read.ok ? null : read.why;
};

describe('reading a record', () => {
  it('takes each kind as it is', () => {
    expect(ok(catchup)).toEqual(catchup);
    const rest = [
      {
        kind: 'performance',
        date: '2026-12-11',
        title: 'Led it',
        good: true,
        text: 'No incidents',
        themes: [],
        catchup: 'c1',
      },
      { kind: 'meeting', date: '2026-12-08', title: 'Go or no-go', text: '', actions: [] },
      { kind: 'comment', date: '2026-11-24', text: 'Kind to Ella' },
    ];
    for (const record of rest) expect(ok(record)).toEqual(record);
    expect(RECORD_KINDS).toEqual([
      'catchup',
      'performance',
      'meeting',
      'comment',
      'journey',
      'action',
    ]);
  });
  it('fills in what a short catchup leaves out, sharing nothing', () => {
    const parts = [{ id: 'p', text: 'x' }];
    expect(
      ok({ kind: 'catchup', date: '2026-12-31', parts, actions: [{ id: 'a', text: 'y' }] }),
    ).toEqual({
      kind: 'catchup',
      date: '2026-12-31',
      time: null,
      minutes: null,
      draft: false,
      sentiment: null,
      headline: '',
      themes: [],
      parts: [{ id: 'p', heading: '', text: 'x', shared: false }],
      actions: [{ id: 'a', text: 'y', due: null, doneOn: null, assignee: null }],
    });
  });
  it('fills in what the other kinds leave out', () => {
    const date = '2026-12-31';
    expect(ok({ kind: 'catchup', date })).toMatchObject({ parts: [], actions: [], themes: [] });
    expect(ok({ kind: 'performance', date, title: 'x', good: false })).toEqual({
      kind: 'performance',
      date,
      title: 'x',
      good: false,
      text: '',
      themes: [],
      catchup: null,
    });
    expect(ok({ kind: 'meeting', date, title: 'x' })).toMatchObject({ text: '' });
  });
  it('shares a section only for a plain true', () => {
    for (const shared of ['true', 1, {}])
      expect(why({ parts: [{ id: 'p', text: 'x', shared }] })).toBe('parts');
  });
  it('drops anything it doesn’t know, so nothing extra is ever stored', () => {
    expect(ok({ ...catchup, addedBy: 'someone', extra: 1 })).toEqual(catchup);
  });
  it('names the field that is wrong', () => {
    expect(why({ kind: 'mood' })).toBe('kind');
    expect(why({ date: '2026-02-30' })).toBe('date');
    for (const time of ['25:00', '9:00', 9]) expect(why({ time })).toBe('time');
    for (const minutes of [0, 1441, 1.5, '45']) expect(why({ minutes })).toBe('minutes');
    expect(why({ draft: 'no' })).toBe('draft');
    expect(why({ sentiment: 'happy' })).toBe('sentiment');
    expect(why({ headline: 'x'.repeat(201) })).toBe('headline');
    for (const themes of ['x', [''], ['x'.repeat(41)], Array(21).fill('t'), [1]])
      expect(why({ themes })).toBe('themes');
    const action = { id: 'a', text: 'y' };
    for (const actions of [
      {},
      [null],
      [{ ...action, id: '' }],
      [{ ...action, text: ' ' }],
      [{ ...action, due: 'soon' }],
      [{ ...action, doneOn: 1 }],
      [{ ...action, assignee: 4 }],
      [action, action],
      Array(51).fill(action),
    ])
      expect(why({ actions })).toBe('actions');
    for (const parts of [
      {},
      [null],
      [{ text: 'x' }],
      [{ id: 'p', text: 4 }],
      [{ id: 'p', text: '', heading: 4 }],
      [
        { id: 'p', text: 'x' },
        { id: 'p', text: 'x' },
      ],
    ])
      expect(why({ parts })).toBe('parts');
    for (const value of [null, 'x', []])
      expect(readRecord(value)).toEqual({ ok: false, why: 'kind' });
  });
  it('holds a catchup’s notes to 20,000 characters together', () => {
    const half = { text: 'x'.repeat(10_000) };
    expect(
      why({
        parts: [
          { id: 'a', ...half },
          { id: 'b', ...half },
        ],
      }),
    ).toBeNull();
    expect(
      why({
        parts: [
          { id: 'a', ...half },
          { id: 'b', heading: 'x', ...half },
        ],
      }),
    ).toBe('parts');
  });
  it('checks the other kinds', () => {
    const good = { kind: 'performance', date: '2026-12-11', title: 'Led it', good: true, text: '' };
    expect(why({ good: 'yes' }, good)).toBe('good');
    expect(why({ title: ' ' }, good)).toBe('title');
    expect(why({ text: 'x'.repeat(20_001) }, good)).toBe('text');
    expect(why({ themes: 1 }, good)).toBe('themes');
    expect(why({ text: '' }, { kind: 'comment', date: '2026-12-11' })).toBe('text');
    expect(why({ title: 5 }, { kind: 'meeting', date: '2026-12-11', text: '' })).toBe('title');
    expect(why({ text: 5 }, { kind: 'meeting', date: '2026-12-11', title: 'x' })).toBe('text');
  });
});

describe('the timeline', () => {
  const at = (id: string, date: string, addedAt: number) => ({ id, date, addedAt });
  it('is newest first by date, then by when it was added', () => {
    const list = [
      at('a', '2026-01-01', 9),
      at('b', '2026-01-02', 1),
      at('c', '2026-01-02', 2),
      at('d', '2026-01-02', 2),
    ];
    expect(byNewest(list).map((r) => r.id)).toEqual(['c', 'd', 'b', 'a']);
    expect(list[0]!.id).toBe('a');
  });
  it('leaves a draft out of what is counted', () => {
    const records = [
      ok(catchup),
      ok({ ...catchup, draft: true }),
      ok({ kind: 'comment', date: '2026-01-01', text: 'x' }),
    ];
    expect(finishedCatchups(records)).toEqual([catchup]);
  });
  it('counts a theme once a catchup, whatever its capitals, most first', () => {
    const themed = (...themes: string[]) => ok({ ...catchup, themes });
    expect(
      themeCounts([
        themed('Migration', 'migration'),
        themed('On-Call', 'Migration'),
        themed('Alerts'),
      ]),
    ).toEqual([
      { theme: 'Migration', catchups: 2 },
      { theme: 'Alerts', catchups: 1 },
      { theme: 'On-Call', catchups: 1 },
    ]);
  });
});

describe('reading a journey and an action of its own', () => {
  const act = (id: string) => ({ id, text: 'Do it', due: null, doneOn: null, assignee: null });
  const step = (id: string, over: object = {}) => ({
    id,
    title: 'A step',
    text: '',
    doneOn: null,
    action: null,
    ...over,
  });
  const journey = {
    kind: 'journey',
    date: '2027-01-01',
    title: 'New Starter',
    phases: [
      {
        id: 'p1',
        title: 'Before',
        steps: [
          step('a', { action: 'x' }),
          step('b', { doneOn: '2027-01-02', course: { itemId: 'k_1', courseId: 'c-1' } }),
        ],
      },
    ],
    actions: [act('x')],
  };
  const withSteps = (...steps: object[]) => ({ phases: [{ id: 'p', title: 'One', steps }] });

  it('takes both as they are', () => {
    expect(ok(journey)).toEqual(journey);
    const solo = { kind: 'action', date: '2027-01-01', actions: [{ ...act('x'), sentTo: 'plan' }] };
    expect(ok(solo)).toEqual(solo);
  });

  it('fills in what a short one leaves out, and drops an action no step names', () => {
    const read = ok({
      kind: 'journey',
      date: '2027-01-01',
      title: 'x',
      phases: [
        { id: 'p', title: 'One', steps: [{ id: 'a', title: 'A step' }] },
        { id: 'q', title: 'Two' },
      ],
      actions: [act('nobody')],
    });
    expect(read).toMatchObject({
      phases: [{ steps: [step('a')] }, { steps: [] }],
      actions: [],
    });
    expect(ok({ kind: 'journey', date: '2027-01-01', title: 'x' })).toMatchObject({
      phases: [],
      actions: [],
    });
  });

  it('keeps done to the action, where a step has one', () => {
    const read = ok({ ...journey, ...withSteps(step('a', { action: 'x', doneOn: '2027-01-02' })) });
    expect(read).toMatchObject({ phases: [{ steps: [{ doneOn: null, action: 'x' }] }] });
  });

  it('refuses steps that can’t be right', () => {
    const phases = [
      withSteps(step('a', { action: 'gone' })),
      withSteps(step('a', { action: 'x' }), step('b', { action: 'x' })),
      withSteps(step('a', { course: { itemId: 'a/b', courseId: 'c' } })),
      {
        phases: ['p', 'q'].map((id) => ({ id, title: 'x', steps: [step('same')] })),
      },
      {
        phases: ['p', 'q'].map((id) => ({
          id,
          title: 'x',
          steps: Array.from({ length: 101 }, (_, i) => step(`${id}${i}`)),
        })),
      },
    ];
    for (const over of phases) expect(why(over, journey)).toBe('phases');
  });

  it('takes one action alone', () => {
    const solo = { kind: 'action', date: '2027-01-01', actions: [] as object[] };
    expect(why({}, solo)).toBe('actions');
    expect(why({ actions: [act('a'), act('b')] }, solo)).toBe('actions');
  });
});
