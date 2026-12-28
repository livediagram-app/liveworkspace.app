// @vitest-environment jsdom
// A number field takes a decimal typed digit by digit, a minus typed first and an empty box while it is typed into
// (liveplanner/docs/specs/026-plan/automations.md "The rule builder").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DecimalInput } from './DecimalInput';

afterEach(cleanup);

const onValue = vi.fn();
function Field({ optional, start = 3 }: { optional?: boolean; start?: number }) {
  const [value, setValue] = useState<number | undefined>(start);
  return (
    <>
      <DecimalInput
        aria-label="Value"
        optional={optional ?? false}
        value={value}
        onValue={(n) => {
          setValue(n);
          onValue(n);
        }}
      />
      <button onClick={() => setValue(12)}>Elsewhere</button>
    </>
  );
}
const field = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Value' });
// Each text the browser reports as the characters are typed.
const type = (...texts: string[]) => {
  for (const value of texts) fireEvent.change(field(), { target: { value } });
};

describe('DecimalInput', () => {
  it('takes 0.05 and -0.5 typed digit by digit', () => {
    render(<Field />);
    type('0', '0.0');
    expect(field().value).toBe('0.0');
    type('0.05');
    expect(onValue).toHaveBeenLastCalledWith(0.05);
    // A lone minus reads as an empty box.
    type('', '-0');
    expect(field().value).toBe('-0');
    type('-0.5');
    expect(onValue).toHaveBeenLastCalledWith(-0.5);
  });

  it('keeps the value while emptied, and shows it again when left', () => {
    render(<Field />);
    onValue.mockClear();
    type('');
    expect(field().value).toBe('');
    expect(onValue).not.toHaveBeenCalled();
    fireEvent.blur(field());
    expect(field().value).toBe('3');
  });

  it('passes on nothing for an optional field emptied, and follows a change made elsewhere', () => {
    render(<Field optional />);
    type('');
    expect(onValue).toHaveBeenLastCalledWith(undefined);
    expect(field().value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(field().value).toBe('12');
  });
});
