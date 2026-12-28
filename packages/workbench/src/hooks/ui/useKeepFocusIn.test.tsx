// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useKeepFocusIn } from './useKeepFocusIn';

afterEach(cleanup);

function Popover({ step }: { step: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useKeepFocusIn(ref, String(step));
  return (
    <>
      <button type="button">outside {step < 2 ? 'here' : ''}</button>
      <div ref={ref} role="dialog" tabIndex={-1}>
        <button key={step} type="button">
          inside
        </button>
      </div>
    </>
  );
}

it('takes focus when the control inside that had it goes', () => {
  const { rerender } = render(<Popover step={0} />);
  act(() => screen.getByRole('button', { name: 'inside' }).focus());
  rerender(<Popover step={1} />);
  expect(document.activeElement).toBe(screen.getByRole('dialog'));
});

it('leaves focus alone when it was never inside, or has moved out', () => {
  const { rerender } = render(<Popover step={0} />);
  rerender(<Popover step={1} />);
  expect(document.activeElement).toBe(document.body);
  act(() => screen.getByRole('button', { name: 'inside' }).focus());
  const outside = screen.getByRole('button', { name: /outside/ });
  act(() => outside.focus());
  rerender(<Popover step={2} />);
  expect(document.activeElement).toBe(outside);
});
