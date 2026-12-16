// @vitest-environment jsdom

// Answer Goes To and the built-ins (docs/specs/030-forms/forms.md "Mapping: where an answer goes"; Work Tracker 1889):
// a Single Choice of the four levels is offered the card's own Priority, and New Field never makes a second field of a
// built-in's name.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition, FormQuestion } from '@liveplanner/forms';
import type { ItemTypeDef } from '@liveplanner/items';
import type { FormActions } from '@/hooks/forms/useFormActions';
import { FormBuilderContext, type FormBuilderValue } from './form-builder-context';
import { AnswerGoesTo } from './AnswerGoesTo';

afterEach(cleanup);

const task: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'priority', 'due'],
  custom: [],
};
const levels: FormQuestion = {
  id: 'q-1',
  type: 'single',
  prompt: 'Priority',
  options: ['Urgent', 'High', 'Medium', 'Low'],
};
const form: FormDefinition = {
  v: 1,
  heading: 'Task Form',
  sections: [{ id: 's-1', title: '', questions: [levels] }],
  destination: { typeId: 'task', status: 'todo' },
};

function show(question: FormQuestion) {
  let changed: FormDefinition | null = null;
  const addFieldFor = vi.fn(() => 'f-new');
  const value = {
    form,
    canEdit: true,
    actions: {
      changeForm: (change: (f: FormDefinition) => FormDefinition) => {
        changed = change(form);
      },
      addFieldFor,
    } as unknown as FormActions,
    selectedId: null,
    select: () => {},
    focusId: null,
    clearFocus: () => {},
    type: task,
    types: [task],
    openSettings: () => {},
  } satisfies FormBuilderValue;
  render(
    <FormBuilderContext.Provider value={value}>
      <AnswerGoesTo question={question} />
    </FormBuilderContext.Provider>,
  );
  return { changed: () => changed, addFieldFor };
}

describe('Answer Goes To and the built-ins', () => {
  it('offers the card’s own Priority and maps the answer to it', async () => {
    const { changed } = show(levels);
    const priority = await screen.findByRole('radio', { name: /^Priority/ });
    expect(priority.textContent).toContain('The card’s own field');
    fireEvent.click(priority);
    expect(changed()!.sections[0]!.questions[0]!.goesTo).toEqual({
      to: 'field',
      fieldId: 'priority',
    });
  });

  it('refuses a New Field named as a built-in', async () => {
    const { addFieldFor } = show(levels);
    // The prompt "Priority" starts the name: the type's own Priority already has it.
    expect(await screen.findByText(/already has a field called “Priority”/)).toBeTruthy();
    const create = screen.getByRole('button', { name: 'Create' });
    expect((create as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('Field name'), { target: { value: 'due date' } });
    expect(await screen.findByText(/already has a field called “due date”/)).toBeTruthy();
    fireEvent.click(create);
    expect(addFieldFor).not.toHaveBeenCalled();
  });
});
