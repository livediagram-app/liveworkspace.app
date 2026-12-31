import { describe, expect, it } from 'vitest';
import { copiedCardFields, type Item } from '@liveplanner/items';
import {
  ROUND_FIELD,
  ROUND_NAME_TEXT,
  answeredInRound,
  askedForm,
  askedOtherwise,
  asksOtherwise,
  changesBeyondSettings,
  compareAsked,
  currentRound,
  findRound,
  keepRounds,
  nextRoundName,
  noteReworded,
  questionsOf,
  readForm,
  renameRound,
  roundNameProblem,
  roundOfCard,
  roundOfCell,
  roundsFull,
  sheetHeaders,
  sheetColumnPlan,
  startRound,
  takeRounds,
  withoutRounds,
  type FormDefinition,
  type FormQuestion,
} from './index';

const JAN = Date.UTC(2027, 0, 4);
const FEB = Date.UTC(2027, 1, 1);

const q = (id: string, over: Partial<FormQuestion> = {}): FormQuestion => ({
  id,
  type: 'nps',
  prompt: `Question ${id}`,
  ...over,
});
const form = (questions: FormQuestion[], over: Partial<FormDefinition> = {}): FormDefinition =>
  readForm({ heading: 'Pulse', sections: [{ id: 's-1', title: '', questions }], ...over })!;
const withQuestions = (f: FormDefinition, questions: FormQuestion[]): FormDefinition => ({
  ...f,
  sections: [{ ...f.sections[0]!, questions }],
});
const start = (f: FormDefinition, received = 10, now = JAN) => startRound(f, { now, received });
// A form's edit as the api stores it.
const save = (stored: FormDefinition, next: FormDefinition, answered: number | null) =>
  noteReworded(stored, keepRounds(stored, next), answered);

describe('starting and naming a round', () => {
  it('makes Round 1 of everything so far, and the new round', () => {
    const f = startRound(form([q('a')]), { now: JAN, received: 3, since: 5 });
    expect(f.rounds).toEqual([
      { name: 'Round 1', startedAt: 5, asked: { a: q('a') } },
      { name: 'Round 2', startedAt: JAN, from: 3 },
    ]);
    expect(currentRound(f)).toBe(2);
    expect([3, 4].map((n) => answeredInRound(f, n))).toEqual([null, 4]);
    expect([0, 1].map((n) => answeredInRound(form([]), n))).toEqual([null, 1]);
    expect(currentRound(form([]))).toBeNull();
    expect(start(form([])).rounds![0]).toEqual({ name: 'Round 1', asked: {} });
  });

  it('takes a name, cleaned, else the next number free', () => {
    const f = startRound(form([]), { now: JAN, received: 0, name: '  March   pulse ' });
    expect(f.rounds![1]!.name).toBe('March pulse');
    expect(nextRoundName(f)).toBe('Round 3');
    expect(nextRoundName(renameRound(f, 1, 'round 3'))).toBe('Round 4');
  });

  it('refuses an empty, long or taken name, and lets a round keep its own', () => {
    const f = renameRound(start(form([])), 1, 'January');
    expect(f.rounds!.map((r) => r.name)).toEqual(['January', 'Round 2']);
    expect(roundNameProblem(f, '  ')).toBe('empty');
    expect(roundNameProblem(f, 'x'.repeat(61))).toBe('long');
    expect(roundNameProblem(f, ' JANUARY ')).toBe('taken');
    expect(roundNameProblem(f, 'January', 1)).toBeNull();
    expect(roundNameProblem(form([]), 'Round 1')).toBe('taken');
    expect(ROUND_NAME_TEXT('empty', '')).toMatch(/Give/);
    expect(ROUND_NAME_TEXT('long', '')).toMatch(/60/);
    expect(ROUND_NAME_TEXT('taken', ' March ')).toBe('This form already has a round called March.');
    expect(renameRound(form([]), 1, 'x').rounds).toBeUndefined();
  });

  it('holds 120 rounds', () => {
    const many = { ...form([]), rounds: Array.from({ length: 120 }, (_, i) => ({ name: `${i}` })) };
    expect(roundsFull(many)).toBe(true);
    expect(roundsFull(form([]))).toBe(false);
  });
});

describe('which round a response is in', () => {
  it('reads a card with none as round 1, and a number the form has no round for as none', () => {
    expect([undefined, null, 1, 3, 4, 0, 1.5, 'x'].map((v) => roundOfCard(v, 3))).toEqual([
      1,
      1,
      1,
      3,
      null,
      null,
      null,
      null,
    ]);
  });

  it('reads a cell by number or name, an empty one as round 1', () => {
    const rounds = [{ name: 'January' }, { name: 'February' }];
    const cells = [
      null,
      undefined,
      { s: ' ' },
      { n: 2 },
      { n: 3 },
      { s: ' february' },
      { s: '1' },
      { s: '9' },
      { s: 'later' },
      { b: true },
    ];
    expect(cells.map((c) => roundOfCell(c, rounds))).toEqual([
      1,
      1,
      1,
      2,
      null,
      2,
      1,
      null,
      null,
      null,
    ]);
  });

  it('finds a round an agent names', () => {
    const f = renameRound(start(form([])), 2, 'March');
    expect([findRound(f, 1), findRound(f, 'march'), findRound(f, ' '), findRound(f, 7)]).toEqual([
      1,
      2,
      null,
      null,
    ]);
    expect(findRound(form([]), 'Round 1')).toBe(1);
  });

  it('is left behind by a copy of the card', () => {
    const fields = { title: 'x', fromForm: 't:1', [ROUND_FIELD]: 2 } as Item['fields'];
    expect(copiedCardFields(fields, undefined)).toEqual({ title: 'x' });
  });
});

describe('a save keeps the rounds the form has', () => {
  const running = start(form([q('a')], { sheet: { tabId: 't', sheetId: 'sheet-1' } }));
  const stored: FormDefinition = {
    ...running,
    sheet: { ...running.sheet!, columns: { '#': 'aaaa', round: 'cccc' } },
  };

  it('from a client that knows nothing of them', () => {
    const old: FormDefinition = {
      v: 1,
      heading: 'New name',
      sections: stored.sections,
      sheet: { ...stored.sheet!, columns: { '#': 'aaaa' } },
    };
    const kept = keepRounds(stored, old);
    expect(kept.heading).toBe('New name');
    expect(kept.rounds).toEqual(stored.rounds);
    expect(kept.sheet!.columns).toEqual({ '#': 'aaaa', round: 'cccc' });
  });

  it('whatever the save says of them, its own Round column aside', () => {
    const next = {
      ...renameRound(stored, 1, 'Mine'),
      reworded: { a: { q: q('a'), at: 1 } },
      sheet: { ...stored.sheet!, columns: { round: 'dddd' } },
    };
    const kept = keepRounds(stored, next);
    expect(kept.rounds).toEqual(stored.rounds);
    expect(kept.reworded).toBeUndefined();
    expect(kept.sheet!.columns).toEqual({ round: 'dddd' });
    // Rounds never made here are none.
    expect(keepRounds(form([]), next).rounds).toBeUndefined();
  });

  it('and lets the column go with another sheet', () => {
    const moved = { ...stored, sheet: { tabId: 't', sheetId: 'sheet-2' } };
    expect(keepRounds(stored, moved).sheet).toEqual({ tabId: 't', sheetId: 'sheet-2' });
    const { sheet: _s, ...toBoard } = stored;
    expect(keepRounds(stored, toBoard).sheet).toBeUndefined();
    const none = { ...stored, sheet: { tabId: 't', sheetId: 'sheet-1' } };
    expect(keepRounds(none, none).sheet!.columns).toBeUndefined();
  });

  it('an editor never goes back to fewer rounds, and takes as many or more', () => {
    const three = start(stored, 20, FEB);
    const { rounds: _r, ...old } = stored;
    expect((takeRounds(stored, old) as FormDefinition).rounds).toEqual(stored.rounds);
    expect(takeRounds(three, stored).rounds).toHaveLength(3);
    expect(takeRounds(stored, three)).toBe(three);
    expect(takeRounds(undefined, old)).toBe(old);
    expect(takeRounds(stored, null)).toBeNull();
  });

  it('a copy starts with none', () => {
    const noted = { ...stored, reworded: { a: { q: q('a'), at: 1 } } };
    const copy = withoutRounds(noted);
    expect(copy.rounds).toBeUndefined();
    expect(copy.reworded).toBeUndefined();
    expect(copy.sheet).toEqual({ tabId: 't', sheetId: 'sheet-1', columns: { '#': 'aaaa' } });
    expect(withoutRounds({ sheet: 'x' })).toEqual({ sheet: 'x' });
  });

  it('a settings change through an older client is still only settings', () => {
    const { rounds: _r, ...old } = { ...stored, limit: 5 };
    expect(changesBeyondSettings(stored, keepRounds(stored, old))).toBe(false);
  });
});

describe('what a round asked', () => {
  const a = q('a', { prompt: 'How likely?' });
  const b = q('b', { type: 'single', options: ['Red', 'Blue'] });

  it('stores nothing for a round that asked what the next one did', () => {
    const three = start(start(form([a, b])), 20, FEB);
    expect(three.rounds![0]!.asked).toEqual({});
    expect(Object.keys(three.rounds![1]!.asked!)).toEqual(['a', 'b']);
    expect(compareAsked(three, 3, 'a')).toBe('same');
    expect(compareAsked(three, 2, 'a')).toBe('same');
  });

  it('tells a reworded, retyped or re-optioned question, and a new one', () => {
    const two = start(form([a, b, q('n', { type: 'number', min: 1 })]));
    const next = withQuestions(two, [
      { ...a, prompt: 'How happy?' },
      { ...b, options: ['Red', 'Green'] },
      q('n', { type: 'number', min: 2 }),
      q('new'),
    ]);
    const asked = (id: string) => compareAsked(next, 2, id);
    expect([asked('a'), asked('b'), asked('n'), asked('new')]).toEqual([
      'changed',
      'changed',
      'changed',
      'new',
    ]);
    // A question this round does not ask has nothing to compare either.
    expect(compareAsked(withQuestions(two, []), 2, 'a')).toBe('changed');
  });

  it('is unchanged by help, Required, where the answer goes, spacing, and the order of options', () => {
    const two = start(form([a, b]));
    const next = withQuestions(two, [
      {
        ...a,
        prompt: ' How  likely? ',
        help: 'Be honest',
        required: true,
        goesTo: { to: 'title' },
      },
      { ...b, options: ['Blue', 'Red'], dropdown: true },
    ]);
    expect([compareAsked(next, 2, 'a'), compareAsked(next, 2, 'b')]).toEqual(['same', 'same']);
  });

  it('keeps the old wording for a question reworded between the answers and the start', () => {
    const f = form([a]);
    const reworded = save(f, withQuestions(f, [{ ...a, prompt: 'How happy?' }]), 10);
    const two = start(reworded, 10);
    expect(two.rounds![0]!.asked!['a']!.prompt).toBe('How likely?');
    expect(two.reworded).toBeUndefined();
    expect(compareAsked(two, 2, 'a')).toBe('changed');
    // A form in no rounds has nothing to differ from.
    expect(compareAsked(f, 1, 'a')).toBe('same');
    // The round after it asked the new wording throughout, so it compares.
    expect(compareAsked(start(two, 20, FEB), 3, 'a')).toBe('same');
  });

  it('compares neither way a question changed with answers on both sides', () => {
    const two = start(form([a]));
    const edited = save(two, withQuestions(two, [{ ...a, prompt: 'How happy?' }]), 12);
    const three = start(edited, 15, FEB);
    expect(three.rounds![1]!.asked!['a']!.mixed).toBe(true);
    expect(compareAsked(three, 3, 'a')).toBe('mixed');
    expect(compareAsked(three, 2, 'a')).toBe('changed');
    expect(readForm(JSON.parse(JSON.stringify(three)))).toEqual(three);
  });

  it('notes a change even when it was changed back after more answers', () => {
    const two = start(form([a]));
    const edited = save(two, withQuestions(two, [{ ...a, prompt: 'How happy?' }]), 12);
    expect(compareAsked(save(edited, withQuestions(edited, [a]), 14), 2, 'a')).toBe('mixed');
    // Changed back before anyone else answered: as if never changed.
    const back = save(edited, withQuestions(edited, [a]), 12);
    expect(back.reworded).toBeUndefined();
    expect(compareAsked(back, 2, 'a')).toBe('same');
  });

  it('notes nothing while the round has no answers, and nothing that changed nothing', () => {
    const two = start(form([a, b]));
    const next = withQuestions(two, [{ ...a, prompt: 'How happy?' }, b]);
    expect(save(two, next, null).reworded).toBeUndefined();
    expect(noteReworded(two, two, 12)).toBe(two);
    expect([asksOtherwise(two, next), asksOtherwise(two, two)]).toEqual([true, false]);
    expect(asksOtherwise(two, withQuestions(two, [a]))).toBe(true);
  });

  it('keeps where the answers went when only that changed, without calling it reworded', () => {
    const two = start(form([a, b]));
    const moved = save(two, withQuestions(two, [{ ...a, goesTo: { to: 'title' } }, b]), 12);
    expect(moved.reworded!['a']).toEqual({ q: a, at: 12 });
    expect(compareAsked(moved, 2, 'a')).toBe('same');
    expect(start(moved, 12, FEB).rounds![1]!.asked!['a']).toEqual(a);
    expect(start(moved, 13, FEB).rounds![1]!.asked!['a']!.goesTo).toEqual({ to: 'title' });
    // Reworded after that, it is.
    const both = save(moved, withQuestions(moved, [{ ...a, prompt: 'New?' }, b]), 13);
    expect(both.reworded!['a']).toEqual({ q: a, at: 12, words: true });
    // The same edit saved again adds nothing.
    expect(save(both, both, 13).reworded).toEqual(both.reworded);
  });

  it('reads an earlier round as it asked: its wording, its columns, and what was deleted since', () => {
    const sheet = { tabId: 't', sheetId: 'sheet-1', columns: { a: 'aaaa', b: 'bbbb' } };
    const text = { id: 'c', type: 'content', prompt: 'Hello', block: 'text' } as FormQuestion;
    const one = form([a, b, text], { sheet });
    const two = start(one);
    const next: FormDefinition = {
      ...withQuestions(two, [{ ...a, prompt: 'How happy?' }, text, q('new')]),
      sheet: { ...sheet, columns: { a: 'aaaa', new: 'nnnn' } },
    };
    const then = askedForm(next, 1);
    expect(then.sections[0]!.questions.map((x) => [x.id, x.prompt])).toEqual([
      ['a', 'How likely?'],
      ['c', 'Hello'],
    ]);
    expect(questionsOf(then).map((x) => x.id)).toEqual(['a', 'b']);
    expect(then.sheet!.columns!['b']).toBe('bbbb');
    expect(askedForm(next, 2)).toBe(next);
    expect(askedForm(form([a]), 1).sections).toHaveLength(1);
    // Three rounds, each its own: the first asked b, the second did not, the third asks it again.
    const three = start(next, 20, FEB);
    expect(askedForm(three, 2).sections[0]!.questions.map((x) => x.prompt)).toEqual([
      'How happy?',
      'Hello',
      'Question new',
    ]);
    expect(questionsOf(askedForm(three, 1)).map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('reads rounds kept without what they asked as asking what the form does', () => {
    const f = { ...form([a]), rounds: [{ name: 'One' }, { name: 'Two' }] };
    expect(questionsOf(askedForm(f, 1))).toEqual([a]);
    expect(compareAsked(f, 2, 'a')).toBe('same');
    expect(start(f, 1, FEB).rounds).toHaveLength(3);
    const bare = {
      ...f,
      rounds: [{ name: 'One' }, { name: 'Two', asked: { a } }, { name: 'Three' }],
    };
    expect(questionsOf(askedForm(bare, 1))).toEqual([a]);
  });

  it('says which rounds asked a question otherwise', () => {
    const two = start(form([a, b]));
    const next = withQuestions(two, [
      { ...a, type: 'rating' },
      { ...b, prompt: 'Other words' },
      q('n'),
    ]);
    expect(askedOtherwise(next)).toEqual(
      new Map([
        ['a', new Map([[1, 'type']])],
        ['b', new Map([[1, 'words']])],
      ]),
    );
    expect(askedOtherwise(form([a])).size).toBe(0);
    // Asked two ways in a round, and otherwise again in the one after.
    const mixed = start(save(two, withQuestions(two, [{ ...a, prompt: 'x' }, b]), 12), 14, FEB);
    expect(askedOtherwise(mixed).get('a')).toEqual(
      new Map([
        [1, 'words'],
        [2, 'words'],
      ]),
    );
  });
});

describe('reading stored rounds', () => {
  const read = (rounds: unknown, reworded?: unknown) =>
    readForm({ heading: 'P', sections: [], rounds, reworded })!;

  it('keeps each round’s place, whatever it holds', () => {
    const f = read([
      'junk',
      {
        name: ' x '.repeat(40),
        startedAt: -1,
        asked: {
          a: q('a', { help: 'x' }),
          b: null,
          c: q('other'),
          d: { type: 'nope' },
          e: { id: 'e', type: 'content', prompt: '' },
          f: { ...q('f'), col: '!!', mixed: true },
          g: { ...q('g'), col: 'aaaa' },
        },
      },
      { name: 'Three', startedAt: 5, from: 7 },
    ]);
    expect(f.rounds).toHaveLength(3);
    expect(f.rounds![0]).toEqual({ name: 'Round 1' });
    expect(f.rounds![1]!.name.length).toBeLessThanOrEqual(60);
    expect(f.rounds![1]!.asked).toEqual({
      a: q('a'),
      b: null,
      f: { ...q('f'), mixed: true },
      g: { ...q('g'), col: 'aaaa' },
    });
    expect(f.rounds![2]).toEqual({ name: 'Three', startedAt: 5, from: 7 });
  });

  it('reads fewer than two as none', () => {
    expect(read([{ name: 'One' }]).rounds).toBeUndefined();
    expect(read('x').rounds).toBeUndefined();
  });

  it('reads what was reworded, less what it cannot', () => {
    const f = read(undefined, {
      a: { q: q('a'), at: 3, words: true },
      b: { q: q('b'), at: 0 },
      c: { q: q('c'), at: -1 },
      d: { q: q('x'), at: 1 },
      e: 5,
    });
    expect(f.reworded).toEqual({ a: { q: q('a'), at: 3, words: true }, b: { q: q('b'), at: 0 } });
    expect(read(undefined, { a: 1 }).reworded).toBeUndefined();
  });
});

describe('the Round column', () => {
  const layout = { rows: ['r001'], cols: ['aaaa', 'bbbb', 'cccc'] };
  const header = new Map([
    ['aaaa', '#'],
    ['bbbb', 'Submitted'],
    ['cccc', 'Round'],
  ]);
  const two = start(form([]));

  it('is asked for only by a form in rounds, and never doubles a question’s heading', () => {
    expect(sheetHeaders(form([])).map((h) => h.header)).toEqual(['#', 'Submitted']);
    expect(sheetHeaders(two).map((h) => h.header)).toEqual(['#', 'Submitted', 'Round']);
    expect(sheetHeaders(start(form([q('r', { prompt: 'round' })]))).map((h) => h.header)).toEqual([
      '#',
      'Submitted',
      'round',
      'Round (2)',
    ]);
  });

  it('is one of its own as a round starts, and found by its heading after', () => {
    const own = sheetColumnPlan({ form: two, layout, header, ownRound: true });
    expect(own.columns['round']).not.toBe('cccc');
    expect(own.cells).toHaveLength(1);
    expect(sheetColumnPlan({ form: two, layout, header }).columns['round']).toBe('cccc');
    const kept = { round: 'bbbb' };
    const at = sheetColumnPlan({ form: two, layout, header, columns: kept, ownRound: true });
    expect(at.columns['round']).toBe('bbbb');
  });
});
