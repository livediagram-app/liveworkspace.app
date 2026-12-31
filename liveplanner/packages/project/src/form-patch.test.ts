import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  addQuestion,
  addSection,
  deleteQuestion,
  deleteSection,
  moveQuestion,
  moveSection,
  patchForm,
  placeQuestion,
  setOptions,
  setQuestionType,
  startRound,
  updateQuestion,
  updateSection,
  type FormDefinition,
  type FormQuestion,
} from '@liveplanner/forms';
import {
  applyFormPatch,
  formPatch,
  formPatchFields,
  isFormPatch,
  withoutFormFields,
  type FormPatch,
} from './form-patch';
import { mergeList } from './id-patch';

// docs/specs/012-collaboration/collab-race-hardening.md "A form's changes travel with what changed".

const q = (id: string, over: Partial<FormQuestion> = {}): FormQuestion => ({
  id,
  type: 'short',
  prompt: id.toUpperCase(),
  ...over,
});
const BASE: FormDefinition = {
  v: 1,
  heading: 'Pulse',
  sections: [
    { id: 's1', title: '', questions: [q('a'), q('b'), q('c'), q('d')] },
    { id: 's2', title: 'More', questions: [q('e'), q('f')] },
    { id: 's3', title: 'Last', questions: [q('g')] },
  ],
};
const CHOICE = patchForm(BASE, {});
CHOICE.sections = [
  {
    id: 's1',
    title: '',
    questions: [q('a', { type: 'single', options: ['Red', 'Blue', 'Green'] })],
  },
];
const DEST: FormDefinition = {
  ...BASE,
  destination: {
    typeId: 'bug',
    status: 'todo',
    fixed: { due: { value: 'x' } },
    typeRules: [{ id: 'r1', questionId: 'a', anyOf: ['x'], typeId: 'task', status: 'todo' }],
  },
  sheet: {
    tabId: 't',
    sheetId: 'sh',
    fixed: [{ id: 'f1', header: 'Source', value: 'web' }],
    columns: { '#': 'A', at: 'B', a: 'C' },
  },
};

// What travels: through JSON, checked as a receiver checks it.
const sent = (before: FormDefinition, after: FormDefinition): FormPatch => {
  const patch = JSON.parse(JSON.stringify(formPatch(before, after))) as FormPatch;
  expect(isFormPatch(patch)).toBe(true);
  return patch;
};
const apply = (form: FormDefinition, patch: FormPatch) => applyFormPatch(form, patch)!;
const layout = (f: FormDefinition) =>
  f.sections.map((s) => `${s.id}:${s.questions.map((x) => x.id).join('')}`).join(' ');
let n = 0;
const newId = (p: string) => `${p}new${(n += 1)}`;

// Every way the builder changes a form.
const CHANGES: Record<string, (f: FormDefinition) => FormDefinition> = {
  'a wording': (f) => updateQuestion(f, 'b', { prompt: 'New' }),
  'a help text set, and required': (f) => updateQuestion(f, 'b', { help: 'x', required: true }),
  'a type': (f) => setQuestionType(f, 'c', 'single'),
  'a question added': (f) => addQuestion(f, 'number', 'b', newId).form,
  'a question added at the start': (f) => {
    const { form, id } = addQuestion(f, 'number', 'a', newId);
    return placeQuestion(form, id!, 0, 0);
  },
  'a question removed': (f) => deleteQuestion(f, 'b'),
  'a question moved': (f) => moveQuestion(f, 'b', 1),
  'a question moved to another section': (f) => placeQuestion(f, 'b', 1, 1),
  'a section split off': (f) => addSection(f, newId, 'b').form,
  'an empty section': (f) => addSection(f, newId, null).form,
  'a section moved': (f) => moveSection(f, 's3', -1),
  'a section removed, its questions kept': (f) => deleteSection(f, 's2'),
  'a section title and rule': (f) =>
    updateSection(f, 's2', { title: 'T', showIf: { questionId: 'a', anyOf: ['x'] } }),
  'the heading, and a setting': (f) => patchForm(f, { heading: 'New', limit: 4, width: 'wide' }),
  'the cover': (f) => patchForm(f, { cover: { imageId: 'pic' } }),
  'nothing left': (f) => ({ ...f, sections: [{ id: 'z', title: '', questions: [q('z1')] }] }),
};

describe('formPatch and applyFormPatch', () => {
  it.each(Object.entries(CHANGES))('carries %s exactly, and back', (_name, change) => {
    const after = change(BASE);
    expect(after).not.toEqual(BASE);
    expect(apply(BASE, sent(BASE, after))).toEqual(after);
    expect(apply(after, sent(after, BASE))).toEqual(BASE);
    // Twice is once.
    const twice = apply(after, sent(BASE, after));
    expect(twice).toBe(after);
  });

  it('carries any run of changes exactly', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const names = Object.keys(CHANGES).filter((k) => k !== 'nothing left');
    for (let run = 0; run < 200; run += 1) {
      const step = (f: FormDefinition) => {
        const all = f.sections.flatMap((s) => s.questions);
        const at = Math.floor(rand() * f.sections.length);
        return rand() < 0.5 && all.length
          ? placeQuestion(f, all[Math.floor(rand() * all.length)]!.id, at, Math.floor(rand() * 5))
          : CHANGES[names[Math.floor(rand() * names.length)]!]!(f);
      };
      const before = [1, 2, 3].reduce(step, BASE);
      const after = [1, 2, 3, 4].reduce(step, before);
      expect(apply(before, sent(before, after))).toEqual(after);
    }
  });

  it('names only what changed', () => {
    expect(formPatch(BASE, updateQuestion(BASE, 'b', { prompt: 'New' }))).toEqual({
      questions: { b: { set: { prompt: 'New' } } },
    });
    expect(formPatch(BASE, moveQuestion(BASE, 'b', 1))).toMatchObject({
      sectionQuestions: { s1: { ids: ['a', 'c', 'b', 'd'] } },
    });
    expect(formPatch(BASE, structuredClone(BASE))).toEqual({});
  });

  it('is null for a form it cannot match by id, and leaves one it cannot read to the whole form', () => {
    const twice = { ...BASE, sections: [{ id: 's1', title: '', questions: [q('a'), q('a')] }] };
    expect(formPatch(undefined, BASE)).toBeNull();
    expect(formPatch(BASE, undefined)).toBeNull();
    expect(formPatch(BASE, twice)).toBeNull();
    expect(formPatch({ heading: 'x' }, BASE)).toBeNull();
    expect(applyFormPatch(twice, {})).toBeNull();
    expect(applyFormPatch({ sections: [null] }, {})).toBeNull();
    expect(applyFormPatch({ sections: [{ id: 's', questions: [{}] }] }, {})).toBeNull();
  });
});

describe('two changes to one form', () => {
  const both = (
    base: FormDefinition,
    a: (f: FormDefinition) => FormDefinition,
    b: (f: FormDefinition) => FormDefinition,
  ) => {
    const pa = sent(base, a(base));
    const pb = sent(base, b(base));
    const one = apply(apply(base, pa), pb);
    expect(apply(apply(base, pb), pa)).toEqual(one);
    return one;
  };

  it('to different fields of one question both stay', () => {
    const out = both(
      BASE,
      (f) => updateQuestion(f, 'a', { prompt: 'New' }),
      (f) => updateQuestion(f, 'a', { help: 'Hint' }),
    );
    expect(out.sections[0]!.questions[0]).toMatchObject({ prompt: 'New', help: 'Hint' });
  });

  it('that each add a question in one place keep both, in one order', () => {
    const add = (id: string) => (f: FormDefinition) => addQuestion(f, 'short', 'b', () => id).form;
    expect(layout(both(BASE, add('x'), add('y')))).toBe('s1:abxycd s2:ef s3:g');
  });

  it('that move different questions keep both moves', () => {
    const out = both(
      BASE,
      (f) => placeQuestion(f, 'd', 0, 0),
      (f) => placeQuestion(f, 'b', 1, 0),
    );
    expect(layout(out)).toBe('s1:dac s2:bef s3:g');
  });

  it('a removal wins over a change', () => {
    const out = both(
      BASE,
      (f) => deleteQuestion(f, 'b'),
      (f) => updateQuestion(f, 'b', { prompt: 'New' }),
    );
    expect(layout(out)).toBe('s1:acd s2:ef s3:g');
  });

  it('a question added to a section someone removed is kept, in the last one', () => {
    const out = both(
      BASE,
      (f) => deleteSection(f, 's2'),
      (f) => addQuestion(f, 'short', 'f', () => 'x').form,
    );
    expect(layout(out)).toBe('s1:abcdef s3:gx');
  });

  it('to different options of one question both stay', () => {
    const out = both(
      CHOICE,
      (f) => setOptions(f, 'a', ['Rouge', 'Blue', 'Green']),
      (f) => setOptions(f, 'a', ['Red', 'Blue', 'Green', 'Pink']),
    );
    expect(out.sections[0]!.questions[0]!.options).toEqual(['Rouge', 'Blue', 'Green', 'Pink']);
  });

  it('to where responses go, part by part', () => {
    const d = DEST.destination!;
    const s = DEST.sheet!;
    const out = both(
      DEST,
      (f) =>
        patchForm(f, {
          destination: { ...d, status: 'done', fixed: {} },
          sheet: { ...s, columns: { ...s.columns, b: 'D' } },
        }),
      (f) =>
        patchForm(f, {
          destination: {
            ...d,
            fixed: { ...d.fixed, owner: { value: 'me' } },
            typeRules: [...d.typeRules!, { ...d.typeRules![0]!, id: 'r2' }],
          },
          sheet: {
            ...s,
            columns: { ...s.columns, c: 'E' },
            fixed: [...s.fixed!, { id: 'f2', header: 'Kind', value: 1 }],
          },
        }),
    );
    expect(out.destination).toMatchObject({ status: 'done', fixed: { owner: { value: 'me' } } });
    expect(out.destination!.typeRules!.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(out.sheet!.columns).toEqual({ '#': 'A', at: 'B', a: 'C', b: 'D', c: 'E' });
    expect(out.sheet!.fixed!.map((c) => c.id)).toEqual(['f1', 'f2']);
  });
});

describe('where responses go', () => {
  it('travels whole when it appears, goes or is another sheet', () => {
    const other = patchForm(DEST, { sheet: { tabId: 't', sheetId: 'sh2' } });
    for (const [a, b] of [
      [BASE, DEST],
      [DEST, BASE],
      [DEST, other],
    ] as const)
      expect(apply(a, sent(a, b))).toEqual(b);
    // A list or a map that comes and goes.
    const { fixed: _f, columns: _c, ...bare } = DEST.sheet!;
    const plain = patchForm(DEST, {
      sheet: bare,
      destination: { typeId: 'bug', status: 'todo' },
    });
    expect(apply(DEST, sent(DEST, plain))).toEqual(plain);
    expect(apply(plain, sent(plain, DEST))).toEqual(DEST);
  });

  it('keeps one sheet’s columns off a form that sends to another, or to none', () => {
    const s = DEST.sheet!;
    const patch = sent(
      DEST,
      patchForm(DEST, { sheet: { ...s, fixed: [], columns: { ...s.columns, b: 'D' } } }),
    );
    const other = patchForm(DEST, { sheet: { tabId: 't', sheetId: 'sh2' } });
    expect(apply(other, patch)).toBe(other);
    expect(apply(BASE, patch)).toBe(BASE);
    const dest = sent(
      DEST,
      patchForm(DEST, { destination: { ...DEST.destination!, status: 'x' } }),
    );
    expect(apply(BASE, dest)).toBe(BASE);
  });
});

describe('rounds', () => {
  const two = startRound(BASE, { now: 5, received: 1, name: 'March' });
  it('are taken when there are at least as many, and never fewer', () => {
    expect(apply(BASE, sent(BASE, two)).rounds).toEqual(two.rounds);
    expect(apply(two, sent(two, BASE)).rounds).toEqual(two.rounds);
    const three = startRound(two, { now: 6, received: 2 });
    const renamed = { ...two, rounds: [two.rounds![0]!, { name: 'April' }] };
    expect(apply(three, sent(two, renamed)).rounds).toEqual(three.rounds);
    expect(apply(two, sent(two, renamed)).rounds![1]!.name).toBe('April');
  });
});

describe('mergeList', () => {
  it('changes, removes and adds what the sender did, keeping what only this side changed', () => {
    const was = ['a', 'b', 'c'];
    expect(mergeList(was, ['a', 'c'], ['A', 'b', 'c'])).toEqual(['A', 'c']);
    expect(mergeList(was, ['a', 'B', 'c'], ['a', 'b', 'c', 'd'])).toEqual(['a', 'B', 'c', 'd']);
    // The same entry changed after: theirs, never this side's older one.
    expect(mergeList(['Rouge', 'b'], ['Rose', 'b'], ['Red', 'b'])).toEqual(['Rose', 'b']);
    // Both added: one order on both sides, a repeat once.
    expect(mergeList(['a'], ['a', 'x'], ['a', 'y'])).toEqual(['a', 'x', 'y']);
    expect(mergeList(['a'], ['a', 'y'], ['a', 'x'])).toEqual(['a', 'x', 'y']);
    expect(mergeList(['a'], ['a', 'x'], ['a', 'x'])).toEqual(['a', 'x']);
    // Moved, over one renamed here.
    expect(mergeList(was, ['c', 'a', 'b'], ['A', 'b', 'c'])).toEqual(['c', 'A', 'b']);
  });
});

describe('isFormPatch', () => {
  it('refuses a malformed frame', () => {
    const bad: unknown[] = [
      null,
      [],
      { set: 4 },
      { set: { sections: [] } },
      { set: { 'sheet.tabId': 'x' } },
      { set: { 'sheet.sheetId': 'x' } },
      { clear: ['v'] },
      { clear: [4] },
      { sheetId: 4 },
      { lists: { other: { was: [], now: [] } } },
      { lists: { 'sheet.fixed': { was: [] } } },
      { lists: [] },
      { sections: { s: { set: { questions: [] } } } },
      { questions: { a: { set: { id: 'z' } } } },
      { questions: { a: { options: { was: 1, now: [] } } } },
      { addQuestions: [{}] },
      { addSections: 'x' },
      { removeQuestions: [4] },
      { order: ['a'] },
      { order: { ids: ['a'], moved: [1] } },
      { sectionQuestions: { s: { ids: 'x', moved: [] } } },
      { sectionQuestions: [] },
      { removeSections: Array.from({ length: 300 }, (_, i) => `s${i}`) },
    ];
    for (const patch of bad) expect(isFormPatch(patch), JSON.stringify(patch)).toBe(false);
    expect(isFormPatch({})).toBe(true);
  });
});

describe('the fields a save holds', () => {
  it('are named, and left out of a peer’s patch, structure and lists kept', () => {
    const patch: FormPatch = {
      set: { heading: 'x', limit: 4 },
      clear: ['width'],
      sections: { s1: { set: { title: 'x' } } },
      questions: {
        a: { set: { prompt: 'x' }, clear: ['help'] },
        b: { set: { prompt: 'y' }, options: { was: ['a'], now: ['b'] } },
      },
      removeQuestions: ['c'],
    };
    expect(formPatchFields(patch)).toEqual([
      'heading',
      'limit',
      'width',
      's:s1:title',
      'q:a:prompt',
      'q:a:help',
      'q:b:prompt',
    ]);
    const held = new Set(['heading', 's:s1:title', 'q:a:prompt', 'q:a:help', 'q:b:prompt']);
    expect(withoutFormFields(patch, (k) => held.has(k))).toEqual({
      set: { limit: 4 },
      clear: ['width'],
      questions: { b: { options: { was: ['a'], now: ['b'] } } },
      removeQuestions: ['c'],
    });
    expect(withoutFormFields(patch, () => false)).toBe(patch);
  });
});

describe('the cost on a form of 100 questions', () => {
  const big: FormDefinition = {
    ...BASE,
    sections: Array.from({ length: 10 }, (_, s) => ({
      id: `s${s}`,
      title: `Section ${s}`,
      questions: Array.from({ length: 10 }, (_, i) =>
        q(`q${s}-${i}`, {
          type: 'single',
          prompt: 'A question of an ordinary length, as people write them',
          help: 'A line of help under it that says what to answer',
          options: ['First', 'Second', 'Third', 'Fourth', 'Fifth'],
        }),
      ),
    })),
  };

  it('is a small part of a save', () => {
    // As the builder leaves it: every object new.
    const after = structuredClone(updateQuestion(big, 'q5-5', { prompt: 'New' }));
    const patch = formPatch(big, after)!;
    const ms = cpuLeastMsOf(() => {
      for (let i = 0; i < 20; i += 1) applyFormPatch(big, formPatch(big, after)!);
    });
    expect(ms / 20).toBeLessThan(cpuBudgetMs(5));
    // What an undo snapshot takes for each change a peer made.
    const applied = cpuLeastMsOf(() => {
      for (let i = 0; i < 20; i += 1) applyFormPatch(big, patch);
    });
    expect(applied / 20).toBeLessThan(cpuBudgetMs(1));
  });
});
