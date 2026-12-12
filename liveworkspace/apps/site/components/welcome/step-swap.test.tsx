// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEAVING_MS, StepSwap } from './step-swap';

// A step change (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour", Motion): the old screen leaves as a
// hidden, unpressable copy while the new one arrives; reduced motion leaves no copy.

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const draw = (id: string, leaving: boolean) => (
  <button type="button" data-copy={leaving ? 'leaving' : 'live'}>
    {id}
  </button>
);

describe('StepSwap', () => {
  it('keeps the old screen as a leaving copy until its animation ends, or the time runs out', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<StepSwap id="a" reduce={false} render={draw} />);
    expect(container.querySelector('[data-leaving]')).toBeNull();
    rerender(<StepSwap id="b" reduce={false} render={draw} late />);
    const leaving = container.querySelector<HTMLElement>('[data-leaving]')!;
    expect(leaving.getAttribute('aria-hidden')).toBe('true');
    expect(leaving.hasAttribute('inert')).toBe(true);
    expect(leaving.textContent).toBe('a');
    expect(screen.getByRole('button').textContent).toBe('b');
    expect(container.querySelector('.wl-step-in-late')).toBeTruthy();
    // In a browser its own animationend lets it go; with no animation (a test DOM) the time does.
    act(() => {
      vi.advanceTimersByTime(LEAVING_MS - 1);
    });
    expect(container.querySelector('[data-leaving]')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(container.querySelector('[data-leaving]')).toBeNull();
  });

  it('under reduced motion just fades the new screen in', () => {
    const { container, rerender } = render(<StepSwap id="a" reduce render={draw} clip />);
    rerender(<StepSwap id="b" reduce render={draw} clip />);
    expect(container.querySelector('[data-leaving]')).toBeNull();
    expect(container.querySelector('.animate-fade-in')).toBeTruthy();
    expect(container.querySelector('.wl-step-in')).toBeNull();
  });
});
