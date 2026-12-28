import { describe, expect, it } from 'vitest';
import { questionsOf, type FormDefinition, type FormQuestion } from '@liveplanner/forms';
import { BUG, bugForm, formDraft, formWorld } from '../testing/forms';
import { setGoesTo, setRespondsTo, syncChoiceField } from './form-draft';

// Where responses and answers go (docs/specs/030-forms/forms.md "Agents"; blueprint forms.md §15 "Names and
// refusals"): Responses Go To and Answer Goes To as an agent names them.
const q = (form: FormDefinition, id: string) => questionsOf(form).find((x) => x.id === id)!;

describe('setRespondsTo', () => {
  it('refuses a sheet given a board’s parts, and a board given a sheet', () => {
    expect(setRespondsTo(formDraft(), { to: 'sheet', column: 'New' })).toMatchObject({
      code: 'responds_to_mixed',
    });
    expect(setRespondsTo(formDraft(), { to: 'board', sheet: 'Budget' })).toMatchObject({
      code: 'responds_to_mixed',
    });
  });

  it('refuses names that are not there, and a column for a new board', () => {
    expect(setRespondsTo(formDraft(), { to: 'sheet', sheet: 'Nope' })).toMatchObject({
      code: 'sheet_unknown',
    });
    expect(setRespondsTo(formDraft(), { to: 'board', board: 'Nope' })).toMatchObject({
      code: 'board_unknown',
    });
    expect(
      setRespondsTo(formDraft(), { to: 'board', board: 'Bugs', column: 'Nope' }),
    ).toMatchObject({
      code: 'column_unknown',
    });
    expect(setRespondsTo(formDraft(), { to: 'board', column: 'New' })).toMatchObject({
      code: 'column_unknown',
    });
  });

  it('keeps the form’s own type on a board that takes it, else the board’s first, else a new one', () => {
    const own = formDraft();
    expect(setRespondsTo(own, { to: 'board', board: 'Bugs' })).toBeNull();
    expect(own.form.destination?.typeId).toBe('bug');
    expect(own.lines.at(-1)).toBe('responses go to Bug cards in New on "Bugs"');

    const world = formWorld();
    const tasks = { ...world, boards: [{ ...world.boards[0]!, types: ['task'] }] };
    const first = formDraft(bugForm(), tasks);
    setRespondsTo(first, { to: 'board', board: 'Bugs' });
    expect(first.form.destination?.typeId).toBe('task');
    expect(first.changedBoards.size).toBe(0);

    const none = { ...world, boards: [{ ...world.boards[0]!, types: [] }] };
    const fresh = formDraft(bugForm(), none);
    setRespondsTo(fresh, { to: 'board', board: 'Bugs' });
    expect(fresh.types.at(-1)).toMatchObject({ label: 'Bug Report' });
  });

  it('takes a board that takes every type as it is', () => {
    const world = formWorld();
    const every = { ...world, boards: [{ ...world.boards[0]!, types: null }] };
    const d = formDraft(bugForm(), every);
    expect(setRespondsTo(d, { to: 'board', board: 'Bugs', cardType: 'Task' })).toBeNull();
    expect(d.changedBoards.size).toBe(0);
  });

  it('shortens a new type’s name to a card type’s length', () => {
    const d = formDraft();
    setRespondsTo(d, { to: 'board', cardType: 'A Very Long Card Type Name Beyond Limits' });
    expect(d.types.at(-1)!.label).toBe('A Very Long Card Type Name B');
  });
});

describe('setGoesTo', () => {
  it('sends an answer back to the Description', () => {
    const d = formDraft();
    expect(setGoesTo(d, q(d.form, 'q-sum'), 'description')).toBeNull();
    expect(q(d.form, 'q-sum').goesTo).toBeUndefined();
  });

  it('needs a board before a field', () => {
    const d = formDraft({ ...bugForm(), destination: undefined });
    expect(setGoesTo(d, q(d.form, 'q-sum'), 'Notes')).toMatchObject({
      code: 'goes_to_needs_board',
    });
  });

  it('refuses an Other answer on an existing choice field, and a type with no room', () => {
    const d = formDraft();
    const other: FormQuestion = { ...q(d.form, 'q-sev'), other: true };
    expect(setGoesTo(d, other, 'Severity')).toMatchObject({ code: 'field_does_not_fit' });
    const full = {
      ...BUG,
      custom: Array.from({ length: 12 }, (_, i) => ({
        id: `f${i}`,
        label: `F${i}`,
        kind: 'text' as const,
      })),
    };
    const crowded = formDraft(bugForm(), { ...formWorld(), types: [full] });
    expect(setGoesTo(crowded, q(crowded.form, 'q-sum'), 'Another')).toMatchObject({
      code: 'fields_full',
    });
  });

  it('makes a field on a type that has none of its own yet', () => {
    const plain = { ...BUG, custom: undefined };
    const d = formDraft(bugForm(), { ...formWorld(), types: [plain] });
    expect(setGoesTo(d, q(d.form, 'q-sum'), 'Notes')).toBeNull();
    expect(d.types[0]!.custom).toEqual([expect.objectContaining({ label: 'Notes', kind: 'text' })]);
  });
});

describe('setGoesTo and the built-ins (Work Tracker 1889)', () => {
  const levels: FormQuestion = {
    id: 'q-sev',
    type: 'single',
    prompt: 'How urgent?',
    options: ['Urgent', 'High', 'Medium', 'Low'],
  };

  it('maps "Priority" to the card’s own Priority, making no field', () => {
    const d = formDraft();
    d.form = {
      ...d.form,
      sections: [{ ...d.form.sections[0]!, questions: [levels] }],
    };
    const before = d.types.find((t) => t.id === 'bug')!.custom!.length;
    expect(setGoesTo(d, levels, 'priority')).toBeNull();
    expect(q(d.form, 'q-sev').goesTo).toEqual({ to: 'field', fieldId: 'priority' });
    expect(d.types.find((t) => t.id === 'bug')!.custom).toHaveLength(before);
    expect(d.typesChanged).toBeFalsy();
  });

  it('maps a Date to Due, and refuses Priority for options that are no levels', () => {
    const d = formDraft();
    const when: FormQuestion = { id: 'q-when', type: 'date', prompt: 'When' };
    d.form = { ...d.form, sections: [{ ...d.form.sections[0]!, questions: [when] }] };
    expect(setGoesTo(d, when, 'Due Date')).toBeNull();
    expect(q(d.form, 'q-when').goesTo).toEqual({ to: 'field', fieldId: 'due' });
    const other = formDraft();
    const sizes: FormQuestion = { ...q(other.form, 'q-sev'), options: ['Minor', 'Major'] };
    expect(setGoesTo(other, sizes, 'Priority')).toMatchObject({
      code: 'field_does_not_fit',
      message: expect.stringContaining('Urgent, High, Medium or Low'),
    });
    expect(other.typesChanged).toBeFalsy();
  });

  it('refuses a built-in that takes no such answer', () => {
    const d = formDraft();
    const ok: FormQuestion = { id: 'q-many', type: 'multi', prompt: 'Areas', options: ['A'] };
    d.form = { ...d.form, sections: [{ ...d.form.sections[0]!, questions: [ok] }] };
    // A Multiple Choice fits Labels' kind; a Checkbox fits no built-in.
    expect(setGoesTo(d, ok, 'Labels')).toBeNull();
    expect(setGoesTo(d, q(d.form, 'q-many'), 'Labels')).toBeNull();
    const box = formDraft();
    expect(setGoesTo(box, q(box.form, 'q-ok'), 'Labels')).toMatchObject({
      code: 'field_does_not_fit',
    });
  });
});

describe('syncChoiceField', () => {
  it('leaves a question that maps nowhere or to a non-choice field alone', () => {
    const d = formDraft();
    expect(syncChoiceField(d, 'q-sum')).toBeNull();
    expect(syncChoiceField(d, 'nope')).toBeNull();
  });

  it('gives a choice field with no options the question’s, and refuses past twenty', () => {
    const bare = {
      ...BUG,
      custom: [{ id: 'f-severity', label: 'Severity', kind: 'choice' as const }],
    };
    const d = formDraft(bugForm(), { ...formWorld(), types: [bare] });
    expect(syncChoiceField(d, 'q-sev')).toBeNull();
    expect(d.types[0]!.custom![0]!.options).toEqual(['Low', 'High']);
    const many = {
      ...BUG,
      custom: [
        {
          id: 'f-severity',
          label: 'Severity',
          kind: 'choice' as const,
          options: Array.from({ length: 20 }, (_, i) => `O${i}`),
        },
      ],
    };
    const crowded = formDraft(bugForm(), { ...formWorld(), types: [many] });
    expect(syncChoiceField(crowded, 'q-sev')).toMatchObject({ code: 'field_options_full' });
  });

  it('refuses a Rating field on a shorter scale, and a field the type hides', () => {
    const stars = { id: 'f-stars', label: 'Stars', kind: 'rating' as const, scale: 5 };
    const hidden = { id: 'f-old', label: 'Old Notes', kind: 'text' as const };
    const type = {
      ...BUG,
      fields: [...BUG.fields, 'f-stars'],
      custom: [...BUG.custom!, stars, hidden],
    };
    const d = formDraft(bugForm(), { ...formWorld(), types: [type] });
    const ten: FormQuestion = { id: 'q-sum', type: 'rating', prompt: 'How bad?', scale: 10 };
    expect(setGoesTo(d, ten, 'Stars')).toMatchObject({ code: 'field_does_not_fit' });
    expect(setGoesTo(d, { ...ten, scale: 5 }, 'Stars')).toBeNull();
    // A question with no scale rates out of 5, past a 3-star field.
    const three = { ...type, custom: [{ ...stars, scale: 3 }, hidden] };
    const small = formDraft(bugForm(), { ...formWorld(), types: [three] });
    expect(setGoesTo(small, { ...ten, scale: undefined }, 'Stars')).toMatchObject({
      code: 'field_does_not_fit',
    });
    expect(setGoesTo(d, q(d.form, 'q-sum'), 'Old Notes')).toMatchObject({
      code: 'field_does_not_fit',
    });
  });

  // Mapped, each read as broken: the answer went to the Description with nothing said.
  it('refuses a field that cannot keep the answer as the question asks it, saying what it takes', () => {
    const custom = [
      { id: 'f-done', label: 'Done', kind: 'percent' as const },
      { id: 'f-stay', label: 'Stay', kind: 'daterange' as const },
      { id: 'f-slot', label: 'Slot', kind: 'daterange' as const, withTime: true },
      { id: 'f-risk', label: 'Danger', kind: 'risk' as const },
      { id: 'f-spent', label: 'Spent', kind: 'duration' as const, timeSpent: true },
    ];
    const type = { ...BUG, fields: [...BUG.fields, ...custom.map((f) => f.id)], custom };
    const d = formDraft(bugForm(), { ...formWorld(), types: [type] });
    const ask = (x: Partial<FormQuestion>): FormQuestion => ({
      id: 'q-sum',
      type: 'number',
      prompt: 'It?',
      ...x,
    });
    const whole = { whole: true, min: 0, max: 100 } as const;
    for (const [asked, field, words] of [
      [ask({}), 'Done', 'min 0 or more'],
      [ask({ type: 'daterange', withTime: true }), 'Stay', 'withTime false'],
      [ask({ type: 'daterange' }), 'Slot', 'withTime true'],
      [ask({ type: 'single', options: ['A', 'B'] }), 'Danger', 'every option is a level'],
      [ask({ type: 'duration' }), 'Spent', 'time tracking'],
    ] as const) {
      const refused = setGoesTo(d, asked, field);
      expect(refused).toMatchObject({ code: 'field_does_not_fit' });
      expect(refused!.message).toContain(words);
    }
    expect(setGoesTo(d, ask(whole), 'Done')).toBeNull();
    expect(setGoesTo(d, ask({ type: 'daterange' }), 'Stay')).toBeNull();
  });

  it('refuses a new field whose name is longer than a card type keeps', () => {
    const d = formDraft();
    const name = 'Which parts of the app does it touch';
    expect(setGoesTo(d, q(d.form, 'q-sum'), name)).toMatchObject({ code: 'too_long' });
    expect(d.typesChanged).toBe(false);
    expect(setGoesTo(d, q(d.form, 'q-sum'), name.slice(0, 32).trim())).toBeNull();
  });

  it('refuses a mapped choice given Other', () => {
    const form = bugForm();
    const withOther = {
      ...form,
      sections: [
        {
          ...form.sections[0]!,
          questions: form.sections[0]!.questions.map((x) =>
            x.id === 'q-sev' ? { ...x, other: true as const } : x,
          ),
        },
      ],
    };
    expect(syncChoiceField(formDraft(withOther), 'q-sev')).toMatchObject({
      code: 'field_does_not_fit',
    });
  });
});

describe('the remaining paths', () => {
  const notes = { id: 'f-notes', label: 'Notes', kind: 'text' as const };
  const typed = { ...BUG, fields: [...BUG.fields, 'f-notes'], custom: [...BUG.custom!, notes] };

  it('keeps the form’s type on a board that takes every type, among several boards', () => {
    const world = formWorld();
    const second = { ...world.boards[0]!, elementId: 'b2', tabId: 'ops', tabName: 'Ops' };
    const d = formDraft(bugForm(), {
      ...world,
      boards: [
        { ...world.boards[0]!, types: null },
        { ...second, types: ['task'] },
      ],
    });
    expect(setRespondsTo(d, { to: 'board', board: 'Bugs' })).toBeNull();
    expect(d.form.destination?.typeId).toBe('bug');
    expect(setRespondsTo(d, { to: 'board', board: 'Ops', cardType: 'Bug' })).toBeNull();
    expect(d.boards.map((b) => b.types)).toEqual([null, ['task', 'bug']]);
    const fresh = formDraft(
      { ...bugForm(), destination: undefined },
      { ...world, boards: [{ ...world.boards[0]!, types: null }] },
    );
    expect(setRespondsTo(fresh, { to: 'board', board: 'Bugs' })).toBeNull();
    expect(fresh.form.destination?.typeId).toBe(fresh.types[0]!.id);
  });

  it('maps to the Title, and reuses a field there is, an Other answer to a text one', () => {
    const d = formDraft(bugForm(), { ...formWorld(), types: [typed] });
    expect(setGoesTo(d, q(d.form, 'q-sum'), 'Title')).toBeNull();
    expect(q(d.form, 'q-sum').goesTo).toEqual({ to: 'title' });
    const other: FormQuestion = { id: 'q-sum', type: 'short', prompt: 'S' };
    expect(setGoesTo(d, other, 'notes')).toBeNull();
    expect(d.types[0]!.custom).toHaveLength(2);
    const otherChoice: FormQuestion = { ...q(d.form, 'q-sev'), other: true };
    expect(setGoesTo(d, otherChoice, 'Notes')).toBeNull();
  });

  it('syncs a choice field among several, and a mapped choice that offers no options yet', () => {
    const d = formDraft(
      {
        ...bugForm(),
        sections: [
          {
            id: 's',
            title: '',
            questions: [
              {
                id: 'q-sev',
                type: 'single',
                prompt: 'S',
                goesTo: { to: 'field', fieldId: 'f-severity' },
              },
            ],
          },
        ],
      },
      { ...formWorld(), types: [typed] },
    );
    expect(syncChoiceField(d, 'q-sev')).toBeNull();
    const withMore = formDraft(
      {
        ...bugForm(),
        sections: [
          {
            id: 's',
            title: '',
            questions: [{ ...q(bugForm(), 'q-sev'), options: ['Low', 'High', 'Urgent'] }],
          },
        ],
      },
      { ...formWorld(), types: [typed] },
    );
    expect(syncChoiceField(withMore, 'q-sev')).toBeNull();
    expect(withMore.types[0]!.custom!.map((f) => f.options)).toEqual([
      ['Low', 'High', 'Urgent'],
      undefined,
    ]);
  });
});

// Columns follow the card type, and fields set automatically stay with it (docs/specs/030-forms/forms.md "Columns
// follow the card type", "Filled in automatically").
describe('setRespondsTo and the card type’s statuses', () => {
  it('takes a board’s first column the type uses, and a new board of the type’s statuses', () => {
    const world = formWorld();
    const cols = world.boards[0]!.columns;
    const second = cols[1]!.status;
    const picky = { ...BUG, statuses: [second, 'review~x'] };
    const typed = { ...world, types: world.types.map((t) => (t.id === 'bug' ? picky : t)) };
    const there = formDraft(bugForm(), typed);
    expect(setRespondsTo(there, { to: 'board', board: 'Bugs' })).toBeNull();
    expect(there.form.destination?.status).toBe(second);
    // A type using none of the board's columns takes its first (the builder warns).
    const none = {
      ...world,
      types: world.types.map((t) => (t.id === 'bug' ? { ...BUG, statuses: ['x~1'] } : t)),
    };
    const stray = formDraft(bugForm(), none);
    setRespondsTo(stray, { to: 'board', board: 'Bugs' });
    expect(stray.form.destination?.status).toBe(cols[0]!.status);

    const fresh = formDraft(bugForm(), typed);
    expect(setRespondsTo(fresh, { to: 'board' })).toBeNull();
    const setup = (
      fresh.newTabs[0]!.elements[0] as {
        planBoard: { columns: { status: string }[]; addTypes: string[] };
      }
    ).planBoard;
    expect(setup.columns.map((c) => c.status)).toEqual([second, 'review~x']);
    expect(setup.addTypes).toEqual(['bug']);
  });

  it('keeps the fields set automatically while the card type stays, and those another type has', () => {
    const fixed = { 'f-severity': { value: 'High' } };
    const form = { ...bugForm(), destination: { ...bugForm().destination!, fixed } };
    const same = formDraft(form);
    setRespondsTo(same, { to: 'board', board: 'Bugs' });
    expect(same.form.destination?.fixed).toEqual(fixed);
    const other = formDraft(form);
    setRespondsTo(other, { to: 'board', board: 'Bugs', cardType: 'Task' });
    expect(other.form.destination).not.toHaveProperty('fixed');
  });
});

describe('setRespondsTo and card type rules (docs/specs/030-forms/forms.md "Choosing the card type by an answer")', () => {
  it('keeps the rules whichever board is named, as each is judged against every board', () => {
    const rule = { id: 'r-1', questionId: 'q-sev', anyOf: ['High'], typeId: 'task', status: 'new' };
    const ruled = { ...bugForm(), destination: { ...bugForm().destination!, typeRules: [rule] } };
    const same = formDraft(ruled);
    expect(setRespondsTo(same, { to: 'board', board: 'Bugs' })).toBeNull();
    expect(same.form.destination?.typeRules).toEqual([rule]);
    const fresh = formDraft(ruled);
    setRespondsTo(fresh, { to: 'board' });
    expect(fresh.form.destination?.typeRules).toEqual([rule]);
  });
});

// A response makes a card of a type, and every board taking the type shows it (docs/specs/030-forms/forms.md
// "Responses Go To"): a card type named alone reuses a board that already shows it, and only a type no board shows
// gets a board of its own, so its cards are never made where nobody sees them.
describe('setRespondsTo by card type alone', () => {
  it('uses the first board that already shows the type, adding none', () => {
    const d = formDraft(bugForm());
    expect(setRespondsTo(d, { to: 'board', cardType: 'Bug' })).toBeNull();
    expect(d.newTabs).toEqual([]);
    expect(d.form.destination).toMatchObject({ tabId: 'bugs', typeId: 'bug' });
  });

  it('adds a board for a type no board shows', () => {
    const d = formDraft(bugForm());
    d.boards = d.boards.map((b) => ({ ...b, types: ['task'] }));
    expect(setRespondsTo(d, { to: 'board', cardType: 'Bug' })).toBeNull();
    expect(d.newTabs).toHaveLength(1);
    expect(d.form.destination).toMatchObject({ tabId: d.newTabs[0]!.id, typeId: 'bug' });
  });
});

describe('setRespondsTo and extra columns', () => {
  it('keeps them on another sheet, and all of the sheet already named', () => {
    const fixed = [{ id: 'x-1', header: 'Source', value: 'Web' }];
    const sheet = { tabId: 'old', sheetId: 'sheet_old', fixed, columns: { '#': 'c1' } };
    const d = formDraft({ ...bugForm(), sheet });
    expect(setRespondsTo(d, { to: 'sheet', sheet: 'Budget' })).toBeNull();
    expect(d.form.sheet).toEqual({ tabId: 'budget', sheetId: 'sheet_budget', fixed });
    d.form = { ...d.form, sheet: { ...d.form.sheet!, columns: { '#': 'c9' } } };
    setRespondsTo(d, { to: 'sheet', sheet: 'Budget' });
    expect(d.form.sheet?.columns).toEqual({ '#': 'c9' });
  });

  it('keeps a value set automatically that the new card type has too', () => {
    const fixed = { priority: { value: 'high' } };
    const d = formDraft({ ...bugForm(), destination: { ...bugForm().destination!, fixed } });
    d.types = d.types.map((t) => ({ ...t, fields: [...new Set([...t.fields, 'priority'])] }));
    setRespondsTo(d, { to: 'board', board: 'Bugs', cardType: 'Task' });
    expect(d.form.destination).toMatchObject({ typeId: 'task', fixed });
  });
});
