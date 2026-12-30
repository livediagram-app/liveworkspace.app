// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { AGREE_OPTIONS, type FormDefinition, type FormQuestion } from '@liveplanner/forms';
import type { FormActions } from '@/hooks/forms/useFormActions';
import { FormBuilderContext, type FormBuilderValue } from './form-builder-context';
import { AnswerArea } from './DefaultAnswer';
import { QuestionSettings, hasQuestionSettings } from './QuestionSettings';
import { SectionRule } from './SectionRule';

// Building with NPS and Agree or Disagree (docs/specs/030-forms/forms.md "Question types", "A default answer",
// "Showing a section only sometimes"): the end labels, a default of 0, and a section shown by a score.

afterEach(cleanup);

const NPS: FormQuestion = {
  id: 'q-nps',
  type: 'nps',
  prompt: 'Recommend us?',
  lowLabel: 'Not likely',
  highLabel: 'Very likely',
};
const AGREE: FormQuestion = {
  id: 'q-easy',
  type: 'agree',
  prompt: 'It was easy',
  options: [...AGREE_OPTIONS],
};
const START: FormDefinition = {
  v: 1,
  heading: 'Survey',
  sections: [
    { id: 's-1', title: '', questions: [NPS, AGREE] },
    { id: 's-2', title: 'Why', questions: [] },
  ],
};

let latest = START;
function Builder({ children }: { children: (form: FormDefinition) => React.ReactNode }) {
  const [form, setForm] = useState(START);
  const actions = {
    changeForm: (fn: (f: FormDefinition) => FormDefinition) =>
      setForm((f) => {
        latest = fn(f);
        return latest;
      }),
  } as unknown as FormActions;
  const value = {
    form,
    tabId: 'form',
    canEdit: true,
    actions,
    types: [],
  } as unknown as FormBuilderValue;
  return <FormBuilderContext.Provider value={value}>{children(form)}</FormBuilderContext.Provider>;
}
const question = (form: FormDefinition, i: number) => form.sections[0]!.questions[i]!;

describe('an NPS’s settings', () => {
  it('are its two labels, each of which can be emptied', () => {
    expect(hasQuestionSettings(NPS)).toBe(true);
    expect(hasQuestionSettings(AGREE)).toBe(false);
    render(<Builder>{(f) => <QuestionSettings question={question(f, 0)} />}</Builder>);
    expect(screen.queryByText('Scale')).toBeNull();
    const type = (name: string, value: string) => {
      const box = screen.getByRole('textbox', { name });
      fireEvent.focus(box);
      fireEvent.change(box, { target: { value } });
      fireEvent.blur(box);
    };
    type('Low label', 'Never');
    type('High label', '');
    expect(question(latest, 0)).toMatchObject({ lowLabel: 'Never' });
    expect(question(latest, 0).highLabel).toBeUndefined();
  });
});

describe('a Default Answer', () => {
  it('can be a score of 0, and says it is set', () => {
    render(
      <Builder>{(f) => <AnswerArea question={question(f, 0)}>the question</AnswerArea>}</Builder>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Default Answer' }));
    fireEvent.click(screen.getByRole('radio', { name: /^0 of 10/ }));
    expect(question(latest, 0).fallback).toBe(0);
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Default Answer' }));
    expect(screen.getByRole('button', { name: /Default Answer\s*\(set\)/ })).toBeTruthy();
  });

  it('can be an agreement', () => {
    render(
      <Builder>{(f) => <AnswerArea question={question(f, 1)}>the question</AnswerArea>}</Builder>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Default Answer' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Agree' }));
    expect(question(latest, 1).fallback).toBe('Agree');
  });
});

describe('a section shown by an earlier answer', () => {
  const rule = () => latest.sections[1]!.showIf;
  const open = () => {
    render(<Builder>{(f) => <SectionRule section={f.sections[1]!} index={1} />}</Builder>);
    fireEvent.click(screen.getByRole('button', { name: 'Always shown' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Only when an earlier answer is…' }));
  };

  it('starts at 0, takes a whole group at once and reads it back as a range', () => {
    open();
    expect(rule()).toEqual({ questionId: 'q-nps', anyOf: ['0'] });
    const groups = within(screen.getByRole('group', { name: 'Score groups' }));
    const detractors = groups.getByRole('button', { name: 'Detractors (0 to 6)' });
    expect(detractors.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(detractors);
    expect(rule()!.anyOf).toEqual(['0', '1', '2', '3', '4', '5', '6']);
    expect(detractors.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Shown when Recommend us? is 0 to 6')).toBeTruthy();
    fireEvent.click(groups.getByRole('button', { name: 'Promoters (9 to 10)' }));
    fireEvent.click(detractors);
    expect(rule()!.anyOf).toEqual(['9', '10']);
    expect(screen.getByText('Shown when Recommend us? is 9 or 10')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    expect(rule()!.anyOf).toEqual(['10']);
  });

  it('offers an Agree or Disagree’s five, with no groups', () => {
    open();
    fireEvent.change(screen.getByRole('combobox', { name: 'Question' }), {
      target: { value: 'q-easy' },
    });
    expect(rule()).toEqual({ questionId: 'q-easy', anyOf: ['Strongly Disagree'] });
    expect(screen.queryByRole('group', { name: 'Score groups' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Disagree' }));
    expect(
      screen.getByText('Shown when It was easy is Strongly Disagree or Disagree'),
    ).toBeTruthy();
  });
});
vi.mock('@liveworkspace/workbench/lib/motion-preference', () => ({
  prefersReducedMotion: () => true,
}));
