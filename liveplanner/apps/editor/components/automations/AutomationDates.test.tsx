// @vitest-environment jsdom
// docs/specs/004-interface-design/date-fields.md "Typing and saving": an automation's day saves only once it is whole,
// so a year being typed never leaves a rule on year 2, and Clear empties it.
import './test-kit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldActionPanel } from './step-panels/FieldActionPanel';
import { FieldConditionPanel } from './step-panels/FieldConditionPanel';
import { outline } from './test-fixtures';

afterEach(cleanup);

const SAVED = '2026-12-10';

function check(onChange: ReturnType<typeof vi.fn>, holding: (day: string) => unknown) {
  const box = screen.getByLabelText('Day');
  fireEvent.change(box, { target: { value: '0002-12-10' } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: '2027-12-10' } });
  expect(onChange).toHaveBeenLastCalledWith(holding('2027-12-10'));
  fireEvent.click(screen.getByRole('button', { name: 'Clear Day' }));
  expect(onChange).toHaveBeenLastCalledWith(holding(''));
}

describe('the day in an automation', () => {
  it('waits for a whole date in a Field condition', () => {
    const onChange = vi.fn();
    const at = (day: string) =>
      ({ kind: 'field', field: 'due', op: 'before', value: { day } }) as const;
    render(<FieldConditionPanel condition={at(SAVED)} onChange={onChange} outline={outline()} />);
    check(onChange, at);
  });

  it('waits for a whole date in Set Field', () => {
    const onChange = vi.fn();
    const at = (day: string) =>
      ({ kind: 'set_field', field: 'due', value: { date: { day } } }) as const;
    render(
      <FieldActionPanel
        action={at(SAVED)}
        onChange={onChange}
        outline={outline()}
        invalid={false}
      />,
    );
    check(onChange, at);
  });
});
