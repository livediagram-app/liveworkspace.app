import { describe, expect, it } from 'vitest';
import { readItemCreate, type ItemTypeDef } from '@liveplanner/items';
import {
  PRIORITY_OPTIONS,
  builtInTargetField,
  builtInTargetNamed,
  fieldLabelsOf,
  isBuiltInTargetId,
  priorityOfPick,
  targetFieldOf,
  targetFieldsOf,
} from './built-in-targets';
import { effectiveTarget, fieldChoices, fieldTakes } from './mapping';
import { responseCard } from './card';
import { readForm } from './read';
import { typeQuestionFields, withTypeQuestions } from './type-questions';
import { withQuestionFields } from './question-fields';
import type { FormDefinition, FormQuestion } from './model';
import type { AnswerValue } from './answers';

// Built-in answer targets (docs/specs/030-forms/forms.md "Mapping: where an answer goes"): Priority, Start, Due,
// Labels and Checklist keep an answer in the card's own field, never a second field of that name (Work Tracker 1889).

const task: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'task',
  color: '#2563eb',
  fields: [
    'title',
    'description',
    'status',
    'assignee',
    'priority',
    'start',
    'due',
    'labels',
    'checklist',
    'estimate',
    'f-area',
  ],
  fieldLabels: { due: 'Deadline' },
  custom: [{ id: 'f-area', label: 'Area', kind: 'choice', options: ['Web', 'App'] }],
};
const bare: ItemTypeDef = { ...task, id: 'note', fields: ['title', 'description'], custom: [] };

const q = (over: Partial<FormQuestion> & Pick<FormQuestion, 'type'>): FormQuestion => ({
  id: 'q-1',
  prompt: 'Question',
  ...over,
});
const levels = q({
  type: 'single',
  prompt: 'Priority',
  options: ['urgent', 'High', 'Medium', 'Low'],
});
const day = q({ type: 'date', prompt: 'When' });
const picks = q({ type: 'multi', prompt: 'Steps', options: ['Plan', 'Build'] });

const form = (questions: FormQuestion[], extra: Partial<FormDefinition> = {}): FormDefinition => ({
  v: 1,
  heading: 'Task Form',
  sections: [{ id: 's-1', title: '', questions }],
  destination: { typeId: 'task', status: 'todo' },
  ...extra,
});

describe('the built-in stand-ins', () => {
  it('names each as the type does, only while the type has it', () => {
    expect(builtInTargetField(task, 'priority')).toEqual({
      id: 'priority',
      label: 'Priority',
      kind: 'choice',
      options: PRIORITY_OPTIONS,
    });
    expect(builtInTargetField(task, 'due')).toMatchObject({ label: 'Deadline', kind: 'date' });
    expect(builtInTargetField(task, 'labels')?.kind).toBe('labels');
    expect(builtInTargetField(task, 'checklist')?.kind).toBe('checklist');
    // Not a target, or not on the type.
    expect(builtInTargetField(task, 'assignee')).toBeUndefined();
    expect(builtInTargetField(bare, 'priority')).toBeUndefined();
    expect(isBuiltInTargetId('estimate')).toBe(false);
  });

  it('lists every target in the type’s field order, a custom field among them', () => {
    expect(targetFieldsOf(task).map((f) => f.id)).toEqual([
      'priority',
      'start',
      'due',
      'labels',
      'checklist',
      'f-area',
    ]);
    expect(targetFieldsOf(undefined)).toEqual([]);
    expect(targetFieldOf(task, 'f-area')?.label).toBe('Area');
    expect(targetFieldOf({ ...task, fields: ['title'] }, 'f-area')).toBeUndefined();
  });

  it('reads a pick as its level and names every field', () => {
    expect(priorityOfPick(' High ')).toBe('high');
    expect(priorityOfPick('URGENT')).toBe('urgent');
    expect(priorityOfPick('Odd')).toBe('odd');
    expect(fieldLabelsOf(task)).toEqual(
      expect.arrayContaining(['Priority', 'Deadline', 'Assignee', 'Area']),
    );
    expect(fieldLabelsOf(undefined)).toEqual([]);
  });

  it('finds a built-in by its name only when it takes the question', () => {
    const takes = (f: Parameters<typeof fieldTakes>[1]) => fieldTakes(levels, f);
    expect(builtInTargetNamed(task, ' priority ', takes)?.id).toBe('priority');
    expect(builtInTargetNamed(task, 'Area', takes)).toBeUndefined();
    expect(builtInTargetNamed(task, '', takes)).toBeUndefined();
    expect(builtInTargetNamed(undefined, 'Priority', takes)).toBeUndefined();
  });
});

describe('mapping to a built-in', () => {
  it('offers Priority to a Single Choice of the four levels, never to other options', () => {
    expect(fieldChoices(form([levels]), levels, task).map((c) => c.field.id)).toContain('priority');
    const other = q({ type: 'single', options: ['P1', 'P2'] });
    expect(fieldChoices(form([other]), other, task).map((c) => c.field.id)).not.toContain(
      'priority',
    );
  });

  it('offers Start and Due to a Date, Labels and Checklist to a Multiple Choice', () => {
    expect(fieldChoices(form([day]), day, task).map((c) => c.field.id)).toEqual(['start', 'due']);
    expect(fieldChoices(form([picks]), picks, task).map((c) => c.field.id)).toEqual([
      'labels',
      'checklist',
    ]);
  });

  it('leaves out a built-in set automatically', () => {
    const f = form([levels], {
      destination: { typeId: 'task', status: 'todo', fixed: { priority: { value: 'high' } } },
    });
    expect(fieldChoices(f, levels, task).map((c) => c.field.id)).not.toContain('priority');
  });

  it('resolves a built-in mapping, and breaks it when the type drops the field', () => {
    const mapped = { ...levels, goesTo: { to: 'field' as const, fieldId: 'priority' } };
    expect(effectiveTarget(mapped, task)).toMatchObject({ to: 'field', fieldId: 'priority' });
    expect(effectiveTarget(mapped, bare)).toEqual({ to: 'description', broken: true });
  });

  it('keeps a built-in mapping through readForm', () => {
    const read = readForm(
      form([
        { ...day, goesTo: { to: 'field', fieldId: 'due' } },
        { ...levels, id: 'q-2', goesTo: { to: 'field', fieldId: 'assignee' } },
      ]),
    )!;
    const [a, b] = read.sections[0]!.questions;
    expect(a!.goesTo).toEqual({ to: 'field', fieldId: 'due' });
    // Assignee is no target: read as Description.
    expect(b!.goesTo).toBeUndefined();
  });
});

describe('a response’s card', () => {
  it('writes each answer into the card’s own field, never a field of its name', () => {
    const qs: FormQuestion[] = [
      { ...levels, id: 'q-p', goesTo: { to: 'field', fieldId: 'priority' } },
      { ...day, id: 'q-d', goesTo: { to: 'field', fieldId: 'due' } },
      { ...day, id: 'q-s', goesTo: { to: 'field', fieldId: 'start' } },
      { ...picks, id: 'q-l', goesTo: { to: 'field', fieldId: 'labels' } },
      { ...picks, id: 'q-c', goesTo: { to: 'field', fieldId: 'checklist' } },
    ];
    const answers = new Map<string, AnswerValue>([
      ['q-p', 'High'],
      ['q-d', '2026-12-24'],
      ['q-s', '2026-12-20'],
      ['q-l', ['Plan']],
      ['q-c', ['Build']],
    ]);
    const card = responseCard(form(qs), 'tab', answers, task, 3, false, 0);
    expect(card.fields).toMatchObject({
      priority: 'high',
      due: '2026-12-24',
      start: '2026-12-20',
      labels: ['Plan'],
      checklist: [
        { text: 'Plan', done: false },
        { text: 'Build', done: true },
      ],
    });
    expect(card.fields['description']).toBeUndefined();
    expect(Object.keys(card.fields).filter((k) => k.startsWith('f-'))).toEqual([]);
  });

  // The item store refuses a card of more than 12 labels, so such a response could never be sent.
  it('keeps the first 12 of more picks as labels, and every pick in Description', () => {
    const options = Array.from({ length: 14 }, (_, i) => `Topic ${i + 1}`);
    const many: FormQuestion = { ...picks, options, goesTo: { to: 'field', fieldId: 'labels' } };
    const made = (value: string[]) => {
      const { type, fields } = responseCard(
        form([many]),
        'tab',
        new Map([[many.id, value]]),
        task,
        1,
      );
      expect(typeof readItemCreate({ type, fields, place: { status: 'todo' } })).toBe('object');
      return fields;
    };
    const over = made(options);
    expect(over['labels']).toEqual(options.slice(0, 12));
    expect(over['description']).toContain(options.join(', '));
    expect(made(options.slice(0, 12))['description']).toBeUndefined();
  });
});

describe('questions from the type’s fields', () => {
  it('asks Priority, Start and Due, never Assignee, Labels, Checklist or Estimate', () => {
    const fields = typeQuestionFields(task).map((f) => (f.kind === 'field' ? f.field.id : f.kind));
    expect(fields).toEqual(['title', 'description', 'priority', 'start', 'due', 'f-area']);
    let n = 0;
    const made = withTypeQuestions(form([]), task, () => `q-${(n += 1)}`);
    const priority = made.sections[0]!.questions.find((x) => x.prompt === 'Priority')!;
    expect(priority).toMatchObject({
      type: 'single',
      options: ['Urgent', 'High', 'Medium', 'Low'],
      goesTo: { to: 'field', fieldId: 'priority' },
    });
    expect(made.sections[0]!.questions.find((x) => x.prompt === 'Deadline')).toMatchObject({
      type: 'date',
      goesTo: { to: 'field', fieldId: 'due' },
    });
    // Every question resolves: nothing lands in Description for want of a field.
    for (const x of made.sections[0]!.questions)
      expect(effectiveTarget(x, task).broken).toBeUndefined();
  });
});

describe('fields from questions (Work Tracker 1889)', () => {
  it('maps a question named as a built-in to it, making no field', () => {
    const made = withQuestionFields(form([levels]), task)!;
    expect(made.type).toBe(task);
    expect(made.added).toBe(1);
    expect(made.form.sections[0]!.questions[0]!.goesTo).toEqual({
      to: 'field',
      fieldId: 'priority',
    });
  });

  it('never names a new field as a built-in, and maps one built-in once', () => {
    const text = q({ id: 'q-2', type: 'short', prompt: 'Deadline' });
    const twice = { ...levels, id: 'q-3' };
    const made = withQuestionFields(form([levels, text, twice]), task)!;
    const labels = made.type.custom!.map((f) => f.label);
    expect(labels).toContain('Deadline 2');
    expect(labels).toContain('Priority 2');
    const [a, , c] = made.form.sections[0]!.questions;
    expect(a!.goesTo).toEqual({ to: 'field', fieldId: 'priority' });
    expect(c!.goesTo?.to).toBe('field');
    expect(c!.goesTo).not.toEqual({ to: 'field', fieldId: 'priority' });
  });
});
