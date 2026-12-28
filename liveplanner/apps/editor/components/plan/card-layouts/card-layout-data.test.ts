import { describe, expect, it } from 'vitest';
import {
  ITEM_TYPES,
  itemTitle,
  type Item,
  type ItemHistoryEntry,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { CardThread } from '@liveplanner/project';
import {
  choicesOf,
  dateStripOf,
  dayOfValue,
  daysBetween,
  daysText,
  nextStep,
  percentOf,
  statusTrack,
  subtasksOf,
  timeByStatus,
  totalsByStatus,
  visitedStatuses,
  waitsOnOf,
  checklistRowsOf,
  stintColours,
} from './card-layout-data';
import { feedOf, prEventText, showsThreadTitle } from './card-feed';

// docs/specs/026-plan/plan-board.md "The card layouts": the parts every layout draws, worked out from what the plan
// holds.

const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const card = (id: string, fields: Item['fields'], extra: Partial<Item> = {}): Item => ({
  id,
  type: 'task',
  key: Number(id.replace(/\D/g, '')) || 1,
  rank: 'r',
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: BY,
  updatedBy: BY,
  ...extra,
});
const PHASES = new Map([
  ['todo', 'todo' as const],
  ['doing', 'doing' as const],
  ['done', 'done' as const],
]);
const OPTIONS = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'In Progress' },
  { status: 'done', name: 'Done' },
];
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('the status track', () => {
  it('lights the card’s own and ticks only the states its history shows it in', () => {
    // Never ticked by position (Work Tracker 1850): no history ticks nothing.
    expect(statusTrack(OPTIONS, 'doing').map((s) => s.state)).toEqual([
      'unvisited',
      'current',
      'unvisited',
    ]);
    // Moved back from Done: Done, after the current one, keeps its tick.
    expect(statusTrack(OPTIONS, 'doing', new Set(['done'])).map((s) => s.state)).toEqual([
      'unvisited',
      'current',
      'visited',
    ]);
    expect(statusTrack(OPTIONS, 'gone').map((s) => s.state)).toEqual([
      'unvisited',
      'unvisited',
      'unvisited',
    ]);
    expect(
      statusTrack([...OPTIONS, { status: 'old', name: 'Old', excluded: true }], 'old').at(-1),
    ).toEqual({
      status: 'old',
      name: 'Old',
      state: 'current',
      excluded: true,
    });
  });

  it('marks a state whose Entry Rules the card misses, never its own', () => {
    const rules = [
      { status: 'todo', name: 'To Do' },
      { status: 'doing', name: 'In Progress', blocked: 'Can’t move into In Progress until X' },
    ];
    expect(statusTrack(rules, 'todo')[1]).toMatchObject({
      blocked: 'Can’t move into In Progress until X',
    });
    expect(statusTrack(rules, 'doing')[1]!.blocked).toBeUndefined();
  });

  it('reads the visited states the history answers: skipped, revisited, moved back and none', () => {
    // Skipped On Hold: To Do, then Doing, then Done.
    expect([...visitedStatuses(['todo', 'doing', 'done'], 'done')].sort()).toEqual([
      'doing',
      'todo',
    ]);
    // Revisited and moved back: Done then back to Doing; Done stays visited, Doing is current.
    expect([...visitedStatuses(['todo', 'doing', 'done'], 'doing')].sort()).toEqual([
      'done',
      'todo',
    ]);
    // No history: nothing, unless this screen saw it leave a state.
    expect(visitedStatuses([], 'doing').size).toBe(0);
    expect([...visitedStatuses([], 'doing', ['todo', 'doing'])]).toEqual(['todo']);
  });

  it('offers the next step, or the first when the card is in none', () => {
    expect(nextStep(statusTrack(OPTIONS, 'todo'))?.name).toBe('In Progress');
    expect(nextStep(statusTrack(OPTIONS, 'done'))).toBeNull();
    expect(nextStep(statusTrack(OPTIONS, 'gone'))?.name).toBe('To Do');
  });

  it('counts whole days by the calendar', () => {
    expect(daysBetween(day(2026, 12, 11, 23), day(2026, 12, 15, 1))).toBe(4);
    expect(daysBetween(day(2026, 12, 15), day(2026, 12, 14))).toBe(0);
    expect([0, 1, 4].map(daysText)).toEqual(['Today', '1 day', '4 days']);
  });
});

describe('progress', () => {
  it('finds the subtasks through Parent and counts those done', () => {
    const kids = [card('c2', { status: 'done' }), card('c3', { status: 'doing' })];
    expect(
      subtasksOf([{ fieldId: 'parent', label: 'Subtasks', fromTypes: [], cards: kids }], PHASES),
    ).toEqual({
      cards: kids,
      done: 1,
    });
    expect(
      subtasksOf([{ fieldId: 'f-x', label: 'X', fromTypes: [], cards: kids }], PHASES),
    ).toBeNull();
    expect(
      subtasksOf([{ fieldId: 'parent', label: 'Subtasks', fromTypes: [], cards: [] }], PHASES),
    ).toBeNull();
  });

  it('gives a whole percent, and none of nothing', () => {
    expect(percentOf(4, 7)).toBe(57);
    expect(percentOf(0, 0)).toBe(0);
  });
});

describe('the strip of days', () => {
  const now = day(2026, 12, 15);
  it('reads a day from a date or a moment, and nothing else', () => {
    expect(dayOfValue('2026-12-15')).toBe(new Date(2026, 11, 15).getTime());
    expect(dayOfValue('2026-12-15T09:30')).toBe(new Date(2026, 11, 15).getTime());
    expect(dayOfValue('15/12/2026')).toBeNull();
    expect(dayOfValue(7)).toBeNull();
  });

  it('runs from start to due with today marked, and says the days left', () => {
    const strip = dateStripOf('2026-12-10', '2026-12-23', now)!;
    expect(strip.days).toHaveLength(14);
    expect(strip.days.filter((d) => d.today)).toHaveLength(1);
    expect(strip.days[0]!.start).toBe(true);
    expect(strip.days.at(-1)!.due).toBe(true);
    expect(strip.days.filter((d) => d.past)).toHaveLength(5);
    expect(strip).toMatchObject({ text: '8 days left', tone: 'quiet' });
  });

  it('says due today, soon, late, done, or when it starts', () => {
    expect(dateStripOf(undefined, '2026-12-15', now)!.text).toBe('Due today');
    expect(dateStripOf(undefined, '2026-12-17', now)!).toMatchObject({
      text: '2 days left',
      tone: 'soon',
    });
    expect(dateStripOf(undefined, '2026-12-12', now)!).toMatchObject({
      text: '3 days late',
      tone: 'late',
    });
    expect(dateStripOf(undefined, '2026-12-14', now)!.text).toBe('1 day late');
    expect(dateStripOf(undefined, '2026-12-12', now, true)!.text).toBe('Done');
    expect(dateStripOf('2026-12-17', undefined, now)!.text).toBe('Starts in 2 days');
    expect(dateStripOf('2026-12-01', undefined, now)!.text).toBe('Started');
    expect(dateStripOf(undefined, undefined, now)).toBeNull();
  });

  it('keeps a long range to three weeks, ending on the due day', () => {
    const strip = dateStripOf('2026-10-01', '2027-01-30', now)!;
    expect(strip.days).toHaveLength(21);
  });

  // The range starts two weeks back, on the far side of a clock change in most zones (run in London and New York).
  it.each(['Europe/London', 'America/New_York', 'Australia/Sydney'])(
    'marks today and the due day on a long range across a clock change in %s',
    (zone) => {
      const before = process.env['TZ'];
      process.env['TZ'] = zone;
      try {
        for (const [month, d] of [
          [4, 3],
          [11, 3],
          [3, 12],
          [10, 8],
        ] as const) {
          const at = new Date(2026, month - 1, d).getTime();
          const day = (n: number) => {
            const x = new Date(2026, month - 1, d + n);
            return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
          };
          const strip = dateStripOf(day(-40), day(4), at)!;
          expect(strip.days.filter((x) => x.today)).toHaveLength(1);
          expect(strip.days.filter((x) => x.due)).toHaveLength(1);
        }
      } finally {
        if (before === undefined) delete process.env['TZ'];
        else process.env['TZ'] = before;
      }
    },
  );
});

describe('one-tap answers', () => {
  it('splits the "- " choices off the end of a question', () => {
    expect(choicesOf('Which limit?\n- Keep 5 MB\n- Raise to 20 MB\n')).toEqual({
      lead: 'Which limit?',
      choices: ['Keep 5 MB', 'Raise to 20 MB'],
    });
  });

  it('keeps a comment whole without two to four short choices', () => {
    expect(choicesOf('Just a note').choices).toEqual([]);
    expect(choicesOf('One?\n- Only').choices).toEqual([]);
    expect(choicesOf('Many?\n- a\n- b\n- c\n- d\n- e').choices).toEqual([]);
    expect(choicesOf(`Long?\n- ${'x'.repeat(61)}\n- b`).choices).toEqual([]);
    expect(choicesOf('- a\n- b\nthen words').choices).toEqual([]);
  });
});

describe('time in each status', () => {
  const now = day(2026, 12, 15);
  const entry = (at: number, from: string | null, to: string | null): ItemHistoryEntry => ({
    at,
    by: { name: 'Maya', color: '#000' },
    changes: [{ kind: 'moved', from, to }],
  });

  it('cuts the card’s life at each move, the last running to now', () => {
    const item = card('c1', { status: 'done' }, { createdAt: day(2026, 12, 1) });
    const spans = timeByStatus(
      [entry(day(2026, 12, 10), 'doing', 'done'), entry(day(2026, 12, 4), 'todo', 'doing')],
      item,
      0,
      now,
    );
    expect(spans.map((s) => [s.status, s.current])).toEqual([
      ['todo', false],
      ['doing', false],
      ['done', true],
    ]);
    expect(spans[0]!.from).toBe(day(2026, 12, 1));
    expect(spans.at(-1)!.to).toBe(now);
  });

  it('reads one stretch from the status stamp with no history', () => {
    const item = card('c1', { status: 'doing' });
    expect(timeByStatus([], item, day(2026, 12, 11), now)).toEqual([
      { status: 'doing', from: day(2026, 12, 11), to: now, current: true },
    ]);
    expect(timeByStatus([], card('c1', {}), 0, now)).toEqual([]);
  });

  it('adds up the stretches per status, in the order first reached', () => {
    expect(
      totalsByStatus([
        { status: 'a', from: 0, to: 2, current: false },
        { status: 'b', from: 2, to: 5, current: false },
        { status: 'a', from: 5, to: 6, current: true },
      ]),
    ).toEqual([
      { status: 'a', ms: 3, current: true },
      { status: 'b', ms: 3, current: false },
    ]);
  });
});

describe('what it waits on', () => {
  const BLOCKED_BY = {
    id: 'f-bb',
    label: 'Blocked By',
    kind: 'card' as const,
    linkType: 'task',
    multiple: true,
    blocks: true,
  };
  const BAND = { id: 'f-band', label: 'Salary Band', kind: 'text' as const, required: true };
  const type: ItemTypeDef = {
    ...ITEM_TYPES[1],
    fields: [...ITEM_TYPES[1].fields, BLOCKED_BY.id, BAND.id],
    custom: [BLOCKED_BY, BAND],
  };
  const thread = (id: string, needsResponse: boolean, resolved = false) =>
    ({
      id,
      title: 'Q',
      resolved,
      comments: [
        {
          id: `${id}c`,
          text: 'Which band?\n- A\n- B',
          createdAt: 0,
          authorName: 'AI',
          authorColor: '#000',
          ...(needsResponse ? { needsResponse: true } : {}),
        },
      ],
    }) as unknown as CardThread;

  it('lists open blockers, unanswered questions, empty required fields and a due day gone', () => {
    const blocker = card('c9', { title: 'Sync resolver', status: 'doing' });
    const doneBlocker = card('c8', { title: 'Old', status: 'done' });
    const item = card('c1', { status: 'doing', due: '2026-12-12', 'f-bb': ['c9', 'c8'] });
    const reasons = waitsOnOf({
      item,
      type,
      items: new Map([
        ['c9', blocker],
        ['c8', doneBlocker],
      ]),
      phases: PHASES,
      threads: [thread('t1', true), thread('t2', false), thread('t3', true, true)],
      refOf: (c) => `WI-${c.key}`,
      titleOf: (c) => itemTitle(c),
      now: day(2026, 12, 15),
    });
    expect(reasons).toEqual([
      { kind: 'blocker', itemId: 'c9', text: 'WI-9 Sync resolver' },
      { kind: 'question', threadId: 't1', text: 'Which band?' },
      { kind: 'field', field: 'f-band', text: 'Salary Band is empty' },
      { kind: 'late', text: 'Due 3 days ago' },
    ]);
  });

  it('leaves out a blocker in the Trash or archived, and a required field on a tab the card does not show', () => {
    const item = card('c1', { status: 'doing', 'f-bb': ['c9', 'c8'] });
    const hiding: ItemTypeDef = {
      ...type,
      tabs: [
        {
          id: 't-pay',
          label: 'Pay',
          fields: [BAND.id],
          showWhen: { field: 'title', op: 'contains', value: 'hire' },
        },
      ],
    };
    expect(
      waitsOnOf({
        item,
        type: hiding,
        items: new Map([
          ['c9', card('c9', { title: 'Gone', status: 'trash' })],
          ['c8', card('c8', { title: 'Old', status: 'doing', archived: true })],
        ]),
        phases: PHASES,
        threads: [],
        refOf: (c) => `WI-${c.key}`,
        titleOf: (c) => itemTitle(c),
        now: day(2026, 12, 15),
      }),
    ).toEqual([]);
  });

  it('waits on nothing when nothing stands in the way', () => {
    const item = card('c1', { status: 'done', due: '2026-12-01', 'f-band': 'B' });
    expect(
      waitsOnOf({
        item,
        type,
        items: new Map(),
        phases: PHASES,
        threads: [],
        refOf: () => '',
        titleOf: () => '',
        now: day(2026, 12, 15),
      }),
    ).toEqual([]);
  });
});

describe('the feed', () => {
  const pr = {
    key: 'o/r#4',
    url: 'https://github.com/o/r/pull/4',
    title: 'Storage',
    state: 'merged' as const,
    updatedAt: 30,
  };
  const history: ItemHistoryEntry[] = [
    {
      at: 20,
      by: { name: 'Leo', color: '#000' },
      changes: [
        { kind: 'moved', from: 'todo', to: 'doing' },
        { kind: 'set', field: 'due' },
      ],
    },
  ];
  const threads = [
    {
      id: 't1',
      title: 'T',
      resolved: false,
      comments: [{ id: 'c1', text: 'Hi', createdAt: 10, authorName: 'Maya', authorColor: '#000' }],
    } as unknown as CardThread,
  ];

  it('mixes comments, moves and pull request news, oldest first; a chat keeps only the moves', () => {
    const chat = feedOf({
      threads,
      history,
      prs: [{ name: '#4', status: pr }],
      story: false,
      words: () => 'changed Due',
    });
    expect(chat.map((e) => e.kind)).toEqual(['comment', 'moved', 'pr']);
    const story = feedOf({ threads, history, prs: [], story: true, words: () => 'changed Due' });
    expect(story.map((e) => e.kind)).toEqual(['comment', 'moved', 'change']);
    expect(
      feedOf({ threads, history, prs: [], story: true, words: () => null }).map((e) => e.kind),
    ).toEqual(['comment', 'moved']);
  });

  it('words a pull request’s news by its state', () => {
    expect(prEventText('#4', pr)).toBe('#4 merged');
    expect(prEventText('#4', { ...pr, state: 'closed' })).toBe('#4 closed');
    expect(prEventText('#4', { ...pr, state: 'draft' })).toBe('#4 opened as a draft');
    expect(prEventText('#4', { ...pr, state: 'open', checks: 'failing' })).toBe(
      '#4 has failing checks',
    );
    expect(prEventText('#4', { ...pr, state: 'open' })).toBe('#4 opened');
  });
});

describe('the checklist’s steps', () => {
  it('reads the steps as stored, leaving out what does not read', () => {
    expect(checklistRowsOf(undefined)).toEqual([]);
    expect(checklistRowsOf('x')).toEqual([]);
    expect(
      checklistRowsOf([{ text: 'A', done: true }, { text: 'B' }, null, ['x'], { done: true }]),
    ).toEqual([
      { text: 'A', done: true },
      { text: 'B', done: false },
    ]);
  });
});

describe('the time bar’s colours', () => {
  const phases = new Map<string, 'todo' | 'doing' | 'done'>([
    ['todo', 'todo'],
    ['doing', 'doing'],
    ['review', 'doing'],
    ['qa', 'doing'],
    ['done', 'done'],
  ]);
  const colours = (own: Record<string, string> = {}) =>
    stintColours(
      ['todo', 'doing', 'review', 'doing', 'qa', 'done'],
      (s) => own[s],
      (s) => phases.get(s) ?? 'todo',
      (p) => ({ todo: '#94a3b8', doing: '#f59e0b', done: '#10b981' })[p],
    );

  it('gives each status its column’s colour when the board gives one', () => {
    expect(colours({ review: '#7c3aed' }).get('review')).toBe('#7c3aed');
  });

  it('shades the statuses of one stage apart, the same status always alike', () => {
    const c = colours();
    expect(c.get('doing')).toBe('#f59e0b');
    expect(c.get('review')).toBe('color-mix(in srgb, #f59e0b, #0f172a 30%)');
    expect(c.get('qa')).toBe('color-mix(in srgb, #f59e0b, #ffffff 40%)');
    expect(new Set([c.get('doing'), c.get('review'), c.get('qa')]).size).toBe(3);
    expect(c.get('todo')).toBe('#94a3b8');
    expect(c.get('done')).toBe('#10b981');
    expect(c.size).toBe(5);
  });
});

describe('a thread’s title beside its first comment', () => {
  it('shows a title of its own, not one made from the comment’s opening words', () => {
    expect(showsThreadTitle('Upload limits', 'Which limit should uploads keep?')).toBe(true);
    expect(showsThreadTitle('Which limit should', 'Which limit should uploads keep?')).toBe(false);
    expect(showsThreadTitle('Which  LIMIT should\u2026', 'which limit should uploads keep?')).toBe(
      false,
    );
    expect(showsThreadTitle('Ship it.', 'Ship it')).toBe(false);
    expect(
      showsThreadTitle(
        'Leo Martin: Rollback confirmed, error rate back to 0.1%.',
        'Rollback confirmed, error rate back to 0.1%.',
        'Leo Martin',
      ),
    ).toBe(false);
    expect(showsThreadTitle('Leo Martin: Rollback', 'Something else', 'Leo Martin')).toBe(true);
    expect(showsThreadTitle('Ship the whole thing now', 'Ship the whole')).toBe(false);
    expect(showsThreadTitle('', 'Anything')).toBe(false);
    expect(showsThreadTitle(undefined, 'Anything')).toBe(false);
  });
});
