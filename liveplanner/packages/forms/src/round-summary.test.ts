import { describe, expect, it } from 'vitest';
import type { Item, ItemFields, ItemTypeDef } from '@liveplanner/items';
import {
  cardRoundResponses,
  changeWords,
  pointsText,
  readForm,
  responseCard,
  responseRowWrite,
  roundChange,
  sharePercent,
  sheetResponses,
  sheetRoundResponses,
  startRound,
  summariseRound,
  summariseResponses,
  type AnswerValue,
  type FormDefinition,
  type FormQuestion,
  type RoundResponse,
} from './index';

const q = (id: string, type: FormQuestion['type'], over: Partial<FormQuestion> = {}) => ({
  id,
  type,
  prompt: `Q ${id}`,
  ...over,
});
const form = (questions: FormQuestion[]): FormDefinition =>
  readForm({ heading: 'Pulse', sections: [{ id: 's-1', title: '', questions }] })!;
const start = (f: FormDefinition, received = 1) => startRound(f, { now: 5, received });
const TYPE = {
  id: 'task',
  label: 'Task',
  color: 'sky',
  fields: ['title', 'description'],
  custom: [],
};
const type = TYPE as unknown as ItemTypeDef;

const card = (f: FormDefinition, n: number, answers: Record<string, AnswerValue>, extra = {}) =>
  ({
    id: `i${n}`,
    type: 'task',
    fields: {
      ...responseCard(f, 'tab', new Map(Object.entries(answers)), type, n).fields,
      ...extra,
    } as ItemFields,
  }) as Item;
const given = (round: number | null, answers: Record<string, string | number | boolean>) =>
  ({ round, answers: () => new Map(Object.entries(answers)) }) as RoundResponse;
const words = (f: FormDefinition, responses: RoundResponse[], id: string) =>
  changeWords(summariseRound(f, responses, 2).changes.get(id)!, {
    now: 'March',
    before: 'February',
  });

describe('a response’s round', () => {
  it('is on its card once the form has rounds, and never before', () => {
    const one = form([q('a', 'nps')]);
    expect(card(one, 1, { a: 9 }).fields['formRound']).toBeUndefined();
    expect(card(start(one), 2, { a: 9 }).fields['formRound']).toBe(2);
    const uncounted = responseCard(start(one), 'tab', new Map(), type, null);
    expect(uncounted.fields['formRound']).toBeUndefined();
  });

  it('is in its row’s Round column, a preview nothing counts having none', () => {
    const f = start(form([]));
    const row = (number: number | null) =>
      responseRowWrite({
        form: f,
        answers: new Map(),
        number,
        preview: false,
        at: 0,
        layout: { rows: ['r001', 'r002'], cols: ['aaaa', 'bbbb', 'cccc'] },
        header: new Map([
          ['aaaa', '#'],
          ['bbbb', 'Submitted'],
          ['cccc', 'Round'],
        ]),
        usedRows: new Set(['r001']),
      });
    const round = (w: ReturnType<typeof row>) =>
      w.kind === 'cells' ? w.cells.find((c) => c.c === 'cccc')?.i : undefined;
    expect(round(row(3))).toEqual({ n: 2 });
    expect(round(row(null))).toBeUndefined();
  });
});

describe('reading responses by round', () => {
  it('reads cards oldest first, each as its round asked, less those in the Trash and other forms’', () => {
    const one = form([q('a', 'short', { prompt: 'Old words' })]);
    const before = card(one, 1, { a: 'first' });
    const two = start(one);
    const next = { ...two, sections: [{ ...two.sections[0]!, questions: [q('a', 'short')] }] };
    const items = [
      card(next, 3, { a: 'third' }),
      before,
      card(next, 4, { a: 'gone' }, { status: 'trash' }),
      { ...before, id: 'x', fields: { ...before.fields, fromForm: 'other:1' } },
      { ...before, id: 'y', fields: { title: 'a card' } },
      card(next, 5, { a: 'lost' }, { formRound: 9 }),
    ];
    const read = cardRoundResponses(next, 'tab', items, [type]);
    expect(read.map((r) => r.round)).toEqual([1, 2, null]);
    const latest = (pick: 1 | 2 | 'all') => {
      const s = summariseRound(next, read, pick);
      const [first] = s.questions;
      return { ...s, latest: first!.kind === 'text' ? first!.latest : [] };
    };
    expect(latest(1)).toMatchObject({ latest: ['first'], responses: 1, before: null });
    expect(latest(2)).toMatchObject({ latest: ['third'], before: 1, unplaced: 1, counts: [1, 1] });
    expect(latest('all')).toMatchObject({ latest: ['lost', 'third', 'first'], responses: 3 });
    expect(latest('all').otherwise).toEqual(new Set(['a']));
    // A form in no rounds counts every one of them in its one pile.
    const pile = cardRoundResponses(one, 'tab', items, [type]);
    expect(pile.map((r) => r.round)).toEqual([1, 1, 1]);
    expect(summariseRound(one, pile, 1)).toMatchObject({ responses: 3, counts: [3], before: null });
  });

  it('reads a card by the rule that made its type', () => {
    const f: FormDefinition = {
      ...form([q('a', 'short')]),
      destination: {
        typeId: 'bug',
        status: 'new',
        typeRules: [{ id: 'r', questionId: 'a', anyOf: ['x'], typeId: 'task', status: 'new' }],
      },
    };
    const [r] = cardRoundResponses(f, 'tab', [card(f, 1, { a: 'x' })], [type]);
    expect([...r!.answers(f)]).toEqual([['a', 'x']]);
  });

  it('reads a sheet’s rows, each by its Round cell', () => {
    const columns = { '#': 'aaaa', a: 'bbbb', round: 'cccc' };
    const two = start({ ...form([q('a', 'nps')]), sheet: { tabId: 't', sheetId: 's-1', columns } });
    const cells = new Map([
      ['r001:aaaa', { input: { n: 1 } }],
      ['r001:bbbb', { input: { n: 3 } }],
      ['r002:aaaa', { input: { n: 2 } }],
      ['r002:cccc', { input: { n: 2 } }],
      ['r003:aaaa', { input: { s: 'Total' } }],
    ]);
    const sheet = { layout: { rows: ['r001', 'r002', 'r003'] }, cells } as never;
    const read = sheetRoundResponses(two, sheet);
    expect(read.map((r) => r.round)).toEqual([1, 2]);
    expect([...read[0]!.answers(two)]).toEqual([['a', 3]]);
    // No Round column yet, or no rounds: all the first.
    const { round: _r, ...none } = columns;
    const bare = { ...two, sheet: { ...two.sheet!, columns: none } };
    expect(sheetRoundResponses(bare, sheet).map((r) => r.round)).toEqual([1, 1]);
    expect(sheetResponses(two, sheet)).toHaveLength(2);
    expect(sheetRoundResponses(form([]), sheet)).toEqual([]);
  });

  it('leaves the answers of a round that asked another type out of All Rounds', () => {
    const two = start(form([q('a', 'nps'), q('b', 'nps')]));
    const next = {
      ...two,
      sections: [
        { ...two.sections[0]!, questions: [q('a', 'rating', { scale: 5 }), q('b', 'nps')] },
      ],
    };
    const s = summariseRound(next, [given(1, { a: 4, b: 9 }), given(2, { a: 5 })], 'all');
    expect(s.questions.map((x) => x.answered)).toEqual([1, 1]);
    expect(s.otherwise).toEqual(new Set(['a']));
  });
});

describe('a change since the round before, in words', () => {
  const run = (question: FormQuestion, was: unknown[], now: unknown[]) => {
    const f = start(form([question]));
    const of = (round: number) => (v: unknown) => given(round, { [question.id]: v as string });
    return words(f, [...was.map(of(1)), ...now.map(of(2))], question.id);
  };
  const times = (n: number, v: unknown) => Array.from({ length: n }, () => v);

  it('says an NPS’s, with how many answered each time', () => {
    const was = [...times(4, 10), ...times(4, 8), ...times(2, 2)];
    const now = [...times(9, 10), ...times(9, 8), ...times(2, 2)];
    expect(run(q('a', 'nps'), was, now)).toEqual({
      text: 'Up 15, from 20 to 35',
      note: '10 answers in February, 20 in March.',
    });
  });

  it('warns when so few answered that one could move it', () => {
    expect(run(q('a', 'nps'), [10], [1, 1])).toEqual({
      text: 'Down 200, from 100 to −100',
      note: '1 answer in February, 2 in March. With so few, one answer can move this a lot.',
    });
  });

  it('says a Rating’s and a Number’s average as shown, and no change', () => {
    expect(run(q('a', 'rating', { scale: 5 }), [4, 5, 4], [3, 4, 4]).text).toBe(
      'Down 0.6, from 4.3 to 3.7',
    );
    expect(run(q('a', 'number'), [2], [2]).text).toBe('No change, at 2');
    const f = start(form([q('a', 'rating', { scale: 5 }), q('b', 'number')]));
    const { changes } = summariseRound(f, [given(1, { a: 1, b: 1 }), given(2, { a: 2, b: 2 })], 2);
    expect([changes.get('a'), changes.get('b')]).toMatchObject([
      { better: true },
      { figure: 'average' },
    ]);
    expect(changes.get('b')).not.toHaveProperty('better');
  });

  it('says a share’s in points: who agrees, who ticked, and the option that moved most', () => {
    expect(
      run(q('a', 'agree'), ['Agree', 'Disagree'], ['Agree', 'Strongly Agree', 'Agree']).text,
    ).toBe('Agree or Strongly Agree: up 50 points, from 50% to 100%');
    expect(run(q('a', 'checkbox'), [true, false], [false]).text).toBe(
      'Yes: down 50 points, from 50% to 0%',
    );
    const single = q('a', 'single', { options: ['Red', 'Blue', 'Green'] });
    expect(run(single, ['Red', 'Blue'], ['Blue', 'Green', 'purple']).text).toBe(
      'Red: down 50 points, from 50% to 0%',
    );
    expect(run(single, ['Red', 'Blue'], ['Red', 'Red', 'Green', 'Green']).text).toBe(
      'Blue: down 50 points, from 50% to 0%',
    );
    expect(run(single, ['Blue'], ['Blue']).text).toBe('Red: no change, at 0%');
  });

  it('says each option’s own, an Other nobody gave last time included', () => {
    const f = start(form([q('a', 'single', { options: ['Red', 'Blue'] })]));
    const { changes } = summariseRound(
      f,
      [given(1, { a: 'Red' }), given(2, { a: 'Red' }), given(2, { a: 'Pink' })],
      2,
    );
    expect(changes.get('a')).toMatchObject({
      rows: [
        { label: 'Red', by: -50 },
        { label: 'Blue', by: 0 },
        { label: 'Other', by: 50 },
      ],
    });
    expect([12, -3, 0, 1, -1].map(pointsText)).toEqual([
      '+12 pts',
      '−3 pts',
      '0 pts',
      '+1 pt',
      '−1 pt',
    ]);
  });

  it('says how many answered a question with no figure', () => {
    const text = q('a', 'paragraph');
    expect(run(text, ['x'], ['x', 'y'])).toEqual({ text: '1 more answer, from 1 to 2' });
    expect(run(text, ['x', 'y', 'z'], ['y']).text).toBe('2 fewer answers, from 3 to 1');
    expect(run(text, [], []).text).toBe('No change, at 0 answers');
    expect(run(q('a', 'colour'), [], ['#ff0000']).text).toBe('1 more answer, from 0 to 1');
  });

  it('never compares what was asked otherwise, is new, or nobody answered', () => {
    const two = start(form([q('a', 'nps'), q('b', 'nps')]));
    const questions = [q('a', 'nps', { prompt: 'New words' }), q('b', 'nps'), q('c', 'nps')];
    const next = { ...two, sections: [{ ...two.sections[0]!, questions }] };
    const responses = [given(1, { a: 9 }), given(2, { a: 1, c: 1 })];
    expect(words(next, responses, 'a')).toEqual({
      text: 'Can’t Be Compared',
      note: 'Changed since February.',
    });
    expect(words(next, responses, 'c').note).toBe('New in March.');
    expect(words(next, responses, 'b').text).toBe(
      'Nobody answered this in February, so there is nothing to compare.',
    );
    expect(words(next, [given(1, { b: 9 })], 'b').text).toMatch(/in March/);
    const [s] = summariseResponses(next, []);
    expect(
      changeWords(roundChange(s!, s, 'mixed'), { now: 'March', before: 'February' }).note,
    ).toBe('Changed while a round was running.');
  });

  it('rounds a share as the Summary shows it', () => {
    expect([
      sharePercent(0, 5),
      sharePercent(1, 0),
      sharePercent(1, 1000),
      sharePercent(999, 1000),
      sharePercent(2, 2),
      sharePercent(1, 3),
    ]).toEqual([0, 0, 1, 99, 100, 33]);
  });
});

it('reads only the picked round and the one before, however many there are', () => {
  let f = form([q('a', 'nps')]);
  for (let i = 0; i < 9; i += 1) f = start(f, i);
  let read = 0;
  const responses = Array.from({ length: 5000 }, (_, i): RoundResponse => ({
    round: (i % 10) + 1,
    answers: () => {
      read += 1;
      return new Map([['a', i % 11]]);
    },
  }));
  expect(summariseRound(f, responses, 10).counts).toEqual(Array.from({ length: 10 }, () => 500));
  expect(read).toBe(1000);
});
