// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { AGREE_OPTIONS, checkAnswer, type PublicQuestion } from '@liveplanner/forms';
import { QuestionView, labelsAsOne } from './QuestionView';

// NPS and Agree or Disagree as a respondent answers them (docs/specs/030-forms/forms.md "Question types"): by press,
// by keyboard and by name, with 0 an answer like any other.

afterEach(cleanup);

const NPS: PublicQuestion = {
  id: 'q-nps',
  type: 'nps',
  prompt: 'Recommend us?',
  lowLabel: 'Not likely',
  highLabel: 'Very likely',
};
const AGREE: PublicQuestion = {
  id: 'q-easy',
  type: 'agree',
  prompt: 'It was easy',
  options: [...AGREE_OPTIONS],
};

function Ask({
  q,
  start,
  onChange = () => {},
  disabled = false,
}: {
  q: PublicQuestion;
  start?: unknown;
  onChange?: (v: unknown) => void;
  disabled?: boolean;
}) {
  const [value, setValue] = useState<unknown>(start);
  return (
    <QuestionView
      question={q}
      value={value}
      other=""
      onOther={() => {}}
      disabled={disabled}
      error={checkAnswer(q, value).error}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

const score = (n: number) =>
  screen.getByRole<HTMLButtonElement>('radio', { name: new RegExp(`^${n} of 10`) });
const clear = () => screen.queryByRole('button', { name: /^Clear Answer/ });

describe('an NPS', () => {
  it('offers 0 to 10 in one group named by its question, the ends saying their labels', () => {
    render(<Ask q={{ ...NPS, required: true }} />);
    const group = screen.getByRole('radiogroup', { name: /Recommend us\?.*\(required\)/ });
    expect(group.getAttribute('aria-required')).toBe('true');
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(
      Array.from({ length: 11 }, (_, n) => String(n)),
    );
    expect(score(0).getAttribute('aria-label')).toBe('0 of 10, Not likely');
    expect(score(5).getAttribute('aria-label')).toBe('5 of 10');
    expect(score(10).getAttribute('aria-label')).toBe('10 of 10, Very likely');
  });

  it('takes 0: picked, no error when required, and Clear Answer when not', () => {
    const onChange = vi.fn();
    const { unmount } = render(<Ask q={{ ...NPS, required: true }} onChange={onChange} />);
    expect(screen.getByText('This question is required')).toBeTruthy();
    fireEvent.click(score(0));
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(score(0).getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByText('This question is required')).toBeNull();
    expect(clear()).toBeNull();
    unmount();
    render(<Ask q={NPS} start={0} onChange={onChange} />);
    fireEvent.click(clear()!);
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(screen.queryAllByRole('radio', { checked: true })).toEqual([]);
    expect(document.activeElement).toBe(score(0));
  });

  it('moves and picks with the arrow keys, Home and End, stopping at the ends', () => {
    const onChange = vi.fn();
    render(<Ask q={NPS} onChange={onChange} />);
    // With nothing picked Tab stops on the first.
    expect(screen.getAllByRole('radio').filter((r) => r.tabIndex === 0)).toEqual([score(0)]);
    const press = (n: number, key: string, to: number) => {
      fireEvent.keyDown(score(n), { key });
      expect(onChange).toHaveBeenLastCalledWith(to);
      expect(document.activeElement).toBe(score(to));
      expect(screen.getAllByRole('radio').filter((r) => r.tabIndex === 0)).toEqual([score(to)]);
    };
    press(0, 'End', 10);
    press(10, 'ArrowRight', 10);
    press(10, 'ArrowLeft', 9);
    press(9, 'ArrowDown', 8);
    press(8, 'ArrowUp', 9);
    press(9, 'Home', 0);
    press(0, 'ArrowLeft', 0);
    press(0, 'ArrowRight', 1);
    const calls = onChange.mock.calls.length;
    fireEvent.keyDown(score(1), { key: 'a' });
    expect(onChange).toHaveBeenCalledTimes(calls);
  });

  it('draws no label that was emptied', () => {
    const { lowLabel: _l, highLabel: _h, ...bare } = NPS;
    render(<Ask q={bare} />);
    expect(score(0).getAttribute('aria-label')).toBe('0 of 10');
    expect(screen.queryByText('Not likely')).toBeNull();
    cleanup();
    render(<Ask q={{ ...bare, highLabel: 'Certain' }} />);
    expect(score(10).getAttribute('aria-label')).toBe('10 of 10, Certain');
  });

  it('is only a picture while the form is built', () => {
    render(<Ask q={NPS} disabled />);
    expect(screen.getAllByRole('radio').every((r) => (r as HTMLButtonElement).disabled)).toBe(true);
  });
});

describe('an Agree or Disagree', () => {
  it('offers the five in scale order as radio buttons, and takes one', () => {
    const onChange = vi.fn();
    render(<Ask q={AGREE} onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'It was easy' })).toBeTruthy();
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')!.textContent)).toEqual([
      ...AGREE_OPTIONS,
    ]);
    const pick = screen.getByRole<HTMLInputElement>('radio', { name: 'Strongly Disagree' });
    fireEvent.click(pick);
    expect(onChange).toHaveBeenLastCalledWith('Strongly Disagree');
    expect(pick.checked).toBe(true);
    fireEvent.click(clear()!);
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(pick.checked).toBe(false);
  });

  it('asks for a required one', () => {
    render(<Ask q={{ ...AGREE, required: true }} />);
    expect(screen.getByRole('radiogroup').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('This question is required')).toBeTruthy();
  });
});

it('names both as groups, not as one control', () => {
  expect(labelsAsOne(NPS) || labelsAsOne(AGREE)).toBe(false);
});
