// @vitest-environment jsdom
// Today shifted by whole days (liveplanner/docs/specs/026-plan/automations.md "The rule builder"): its hint names -1 for
// yesterday, so the field takes a minus typed first, and a cleared field stays clear while it is typed into.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TodayShift } from './panel-parts';

afterEach(cleanup);

function Shift({ onChange }: { onChange: (days: number) => void }) {
  const [days, setDays] = useState(3);
  return (
    <TodayShift
      label="Shift"
      days={days}
      onChange={(n) => {
        setDays(n);
        onChange(n);
      }}
    />
  );
}

describe('TodayShift', () => {
  it('leaves a cleared field (or a lone minus) empty under the caret, and takes a negative', () => {
    const onChange = vi.fn();
    render(<Shift onChange={onChange} />);
    const field = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Shift' });
    // A number field reads both a cleared box and a lone "-" as ''.
    fireEvent.change(field, { target: { value: '' } });
    expect(field.value).toBe('');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '-1' } });
    expect(onChange).toHaveBeenLastCalledWith(-1);
    expect(field.value).toBe('-1');
  });

  it('holds a typed number within a year either way, and reads the value again when left', () => {
    const onChange = vi.fn();
    render(<Shift onChange={onChange} />);
    const field = screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Shift' });
    fireEvent.change(field, { target: { value: '900' } });
    expect(onChange).toHaveBeenLastCalledWith(365);
    fireEvent.change(field, { target: { value: '2.7' } });
    expect(onChange).toHaveBeenLastCalledWith(2);
    fireEvent.change(field, { target: { value: '' } });
    fireEvent.blur(field);
    expect(field.value).toBe('2');
  });
});
