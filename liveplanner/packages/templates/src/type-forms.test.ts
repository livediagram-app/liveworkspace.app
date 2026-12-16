import { describe, expect, it } from 'vitest';
import { createShape, type Tab } from '@liveplanner/project';
import { destinationProblem, effectiveTarget, questionsOf } from '@liveplanner/forms';
import { presetSetup, type ItemTypeDef, type PlanBoardSetup } from '@liveplanner/items';
import {
  TYPE_FORMS_MAX,
  planTypeForm,
  suggestedTypeForms,
  typeFormName,
  typeFormQuestions,
} from './type-forms';
import { boardsOf } from './form-start';

// For You forms (docs/specs/030-forms/forms.md "Starting a form", "For You").

const type = (id: string, label: string, extra: Partial<ItemTypeDef> = {}): ItemTypeDef => ({
  id,
  label,
  newTitle: `New ${label}`,
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'priority', 'due'],
  ...extra,
});
const bug = type('bug', 'Bug', {
  color: '#dc2626',
  fields: ['title', 'description', 'status', 'f-sev', 'f-who'],
  custom: [
    { id: 'f-sev', label: 'Severity', kind: 'choice', options: ['Low', 'High'], required: true },
    { id: 'f-who', label: 'Reporter', kind: 'person' },
  ],
});
const task = type('task', 'Task');
const idea = type('idea', 'Idea');
const note = type('note', 'Note');
const story = type('story', 'Story');
const types = [task, bug, idea, note, story];

const kanban = presetSetup('kanban');
const board = (id: string, setup: Partial<PlanBoardSetup> = {}, name = id): Tab => ({
  id,
  name,
  kind: 'board',
  elements: [{ ...createShape('plan-board', 0, 0), planBoard: { ...kanban, ...setup } }],
});
const counts = (pairs: [string, number][] = []) => new Map(pairs);
const formTab = (id: string, typeId: string, rules: string[] = []): Tab => ({
  id,
  name: id,
  kind: 'form',
  elements: [],
  form: {
    v: 1,
    heading: id,
    sections: [
      {
        id: 's-1',
        title: '',
        questions: [{ id: 'q-1', type: 'single', prompt: 'Kind', options: ['A', 'B'] }],
      },
    ],
    destination: {
      typeId,
      status: kanban.columns[0]!.status,
      ...(rules.length
        ? {
            typeRules: rules.map((t, i) => ({
              id: `r-${i}`,
              questionId: 'q-1',
              anyOf: ['A'],
              typeId: t,
              status: kanban.columns[0]!.status,
            })),
          }
        : {}),
    },
  },
});

describe('which types are suggested', () => {
  it('none without boards, or with only an Archive or All Cards board', () => {
    expect(suggestedTypeForms({ tabs: [], types, cardCounts: counts([['task', 4]]) })).toEqual([]);
    const archive = board('a', presetSetup('archive'));
    const all = board('all', presetSetup('all-cards'));
    expect(
      suggestedTypeForms({ tabs: [archive, all], types, cardCounts: counts([['task', 4]]) }),
    ).toEqual([]);
  });

  it('the types a board names, then the types cards are made as, on a board taking them', () => {
    const tabs = [board('b', { addTypes: ['bug'] }, 'Bugs'), board('all', { addTypes: undefined })];
    const made = suggestedTypeForms({ tabs, types, cardCounts: counts([['idea', 2]]) });
    expect(made.map((s) => s.typeId)).toEqual(['idea', 'bug']);
    expect(made[1]).toMatchObject({
      id: 'type-form:bug',
      name: 'Bug Report Form',
      line: 'Each response adds a Bug card to Bugs.',
      color: '#dc2626',
      typeLabel: 'Bug',
    });
    // Title, Description, Severity: the Reporter (a Person) is never asked.
    expect(made[1]!.questions).toEqual(['short', 'paragraph', 'single']);
  });

  it('leaves out a type no board takes, even with cards', () => {
    const tabs = [board('b', { addTypes: ['bug'] })];
    expect(
      suggestedTypeForms({ tabs, types, cardCounts: counts([['task', 9]]) }).map((s) => s.typeId),
    ).toEqual(['bug']);
  });

  it('skips a type that already has a form, by its type or a rule’s', () => {
    const tabs = [
      board('b', { addTypes: ['bug', 'task', 'idea'] }),
      formTab('f1', 'bug'),
      formTab('f2', 'note', ['task']),
    ];
    expect(suggestedTypeForms({ tabs, types, cardCounts: counts() }).map((s) => s.typeId)).toEqual([
      'idea',
    ]);
  });

  it('the most used first, ties in board order, at most TYPE_FORMS_MAX', () => {
    const tabs = [board('b', { addTypes: ['task', 'bug', 'idea', 'note', 'story'] })];
    const made = suggestedTypeForms({
      tabs,
      types,
      cardCounts: counts([
        ['note', 5],
        ['story', 1],
      ]),
    });
    expect(made).toHaveLength(TYPE_FORMS_MAX);
    expect(made.map((s) => s.typeId)).toEqual(['note', 'story', 'task']);
  });

  it('leaves out a type that uses none of its boards’ columns, and reads a form going nowhere', () => {
    const odd = type('odd', 'Odd', { statuses: ['elsewhere'] });
    const blank: Tab = { ...formTab('f0', 'task'), form: { v: 1, heading: 'Blank', sections: [] } };
    const tabs = [board('b', { addTypes: ['odd', 'task'] }), blank];
    expect(
      suggestedTypeForms({ tabs, types: [odd, task], cardCounts: counts() }).map((s) => s.typeId),
    ).toEqual(['task']);
  });

  it('names a form for its type', () => {
    expect(typeFormName(task)).toBe('Task Form');
    expect(typeFormName(type('candidate', 'Candidate'))).toBe('Job Application Form');
    expect(typeFormName(type('x', '  '))).toBe('Card Form');
    // A template's copy of a ready-made type, or one made by hand, is named by its name.
    expect(typeFormName(type('sb-bug', 'Bug'))).toBe('Bug Report Form');
    expect(typeFormName(type('hp-candidate', 'Candidate'))).toBe('Job Application Form');
    expect(typeFormName(type('t-1', 'Feature'))).toBe('Feature Request Form');
    expect(typeFormName(type('constructor', 'Constructor'))).toBe('Constructor Form');
    expect(typeFormQuestions(task)).toEqual(['short', 'paragraph', 'single', 'date']);
  });
});

describe('the form a suggestion makes', () => {
  const tabs = [board('b', { addTypes: ['bug'] }), board('t', { addTypes: ['task'] })];

  it('maps every question to the type’s fields, its responses on the board that takes it', () => {
    let n = 0;
    const form = planTypeForm({ type: task, tabs, types, random: () => ((n += 7) % 100) / 100 })!;
    expect(form.heading).toBe('Task Form');
    expect(form.destination).toEqual({
      tabId: 't',
      typeId: 'task',
      status: kanban.columns[0]!.status,
    });
    const qs = questionsOf(form);
    expect(qs.map((q) => q.prompt)).toEqual(['Title', 'Description', 'Priority', 'Due Date']);
    expect(qs.map((q) => effectiveTarget(q, task).to)).toEqual([
      'title',
      'description',
      'field',
      'field',
    ]);
    const setups = tabs.flatMap((t) => boardsOf(t).map((b) => b.setup));
    expect(destinationProblem(form.destination, setups, types)).toBeNull();
  });

  it('keeps a required field required, and takes the tab’s own name', () => {
    const form = planTypeForm({ type: bug, tabs, types, heading: ' Report a Bug ' })!;
    expect(form.heading).toBe('Report a Bug');
    // Every card needs a title: the Title question is required.
    expect(questionsOf(form)[0]).toMatchObject({ prompt: 'Title', required: true });
    expect(questionsOf(form).find((q) => q.prompt === 'Severity')).toMatchObject({
      required: true,
      goesTo: { to: 'field', fieldId: 'f-sev' },
    });
  });

  it('is null when no board takes the type', () => {
    expect(planTypeForm({ type: idea, tabs, types })).toBeNull();
  });
});
