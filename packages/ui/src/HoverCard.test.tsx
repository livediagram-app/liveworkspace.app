// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoverCard } from './HoverCard';
import { HINT_OPEN_DELAY_MS } from './hint/hint-constants';
import { resetHintRegistry } from './hint/hint-registry';

/** Rests the pointer on the control for as long as a hint waits. */
const hover = (control: Element) => {
  fireEvent.pointerEnter(control, { pointerType: 'mouse' });
  act(() => {
    vi.advanceTimersByTime(HINT_OPEN_DELAY_MS);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  resetHintRegistry();
});

describe('HoverCard', () => {
  it('shows its description on hover, in one line', () => {
    render(
      <HoverCard title="Zoom in" description="Zoom in by 10%.">
        <button type="button" aria-label="Zoom in" />
      </HoverCard>,
    );
    hover(screen.getByRole('button'));
    const card = screen.getByRole('tooltip');
    expect(card.dataset.hint).toBe('hover-card');
    expect(card.textContent).toBe('Zoom in by 10%.');
    // Words alone: the pointer goes through to whatever the card covers (Work Tracker 1797).
    expect(card.className).toContain('pointer-events-none');
  });

  it('holds an action under its words that stays pressable while the pointer is on the card', () => {
    const onSync = vi.fn();
    render(
      <HoverCard
        title="Offline"
        description="Sync first."
        action={
          <button type="button" onClick={onSync}>
            Sync
          </button>
        }
      >
        <button type="button" aria-label="Ask" />
      </HoverCard>,
    );
    hover(screen.getByRole('button', { name: 'Ask' }));
    const card = screen.getByRole('tooltip');
    fireEvent.pointerLeave(screen.getByRole('button', { name: 'Ask' }), { pointerType: 'mouse' });
    expect(card.className).toContain('pointer-events-auto');
    fireEvent.pointerEnter(card);
    fireEvent.click(screen.getByRole('button', { name: 'Sync' }));
    expect(onSync).toHaveBeenCalledOnce();
    expect(screen.getByRole('tooltip')).toBe(card);
  });

  it('shows nothing while disabled, keeping the same control so it keeps its focus', () => {
    const { rerender } = render(
      <HoverCard title="Explorer">
        <button type="button" aria-label="Explorer" />
      </HoverCard>,
    );
    const button = screen.getByRole('button');
    button.focus();
    rerender(
      <HoverCard title="Explorer" disabled>
        <button type="button" aria-label="Explorer" />
      </HoverCard>,
    );
    hover(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.getByRole('button')).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('keeps its layout wrapper and the classes callers pass through', () => {
    const { container } = render(
      <HoverCard title="Bar" block className="h-full" style={{ width: '40%' }}>
        <div />
      </HoverCard>,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toBe('flex w-full h-full');
    expect(wrapper.style.width).toBe('40%');
  });

  it('is inline-flex by default', () => {
    const { container } = render(
      <HoverCard title="Bar">
        <div />
      </HoverCard>,
    );
    expect((container.firstElementChild as HTMLElement).className).toBe('inline-flex');
  });
});

describe('for assistive technology', () => {
  it('describes its control by the description, kept beside any description it had', () => {
    render(
      <HoverCard title="Details view" description="A sortable table.">
        <button type="button" aria-describedby="own">
          Details
        </button>
      </HoverCard>,
    );
    const button = screen.getByRole('button', { name: 'Details' });
    const ids = button.getAttribute('aria-describedby')!.split(' ');
    expect(ids[0]).toBe('own');
    expect(document.getElementById(ids[1]!)?.textContent).toBe('A sortable table.');
  });

  it('adds nothing when there is no description', () => {
    render(
      <HoverCard title="Details view">
        <button type="button">Details</button>
      </HoverCard>,
    );
    expect(screen.getByRole('button').hasAttribute('aria-describedby')).toBe(false);
  });
});

// Work Tracker 1109: a trigger in a Document Picture-in-Picture window (livehuddle's mini view) draws its card in that
// window, placed against that window's size, never in the tab that opened it.
describe('HoverCard in a second document', () => {
  it('portals into the trigger’s own document and places against its window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const pipDoc = frame.contentDocument!;
    const pipWin = frame.contentWindow!;
    const container = pipDoc.body.appendChild(pipDoc.createElement('div'));
    try {
      const listen = vi.spyOn(pipWin, 'addEventListener');
      const { unmount } = render(
        <HoverCard title="Mute" description="Nobody hears you.">
          <button type="button" aria-label="Mute" />
        </HoverCard>,
        { container },
      );
      const button = pipDoc.querySelector('button')!;
      hover(button);
      const card = pipDoc.querySelector('[role="tooltip"]');
      expect(card?.textContent).toBe('Nobody hears you.');
      expect(card?.parentElement).toBe(pipDoc.body);
      expect(document.querySelector('[role="tooltip"]')).toBeNull();
      // Re-placed on the window it shows in: its scroll and resize, not the opener's.
      expect(listen).toHaveBeenCalledWith('resize', expect.any(Function));
      // Escape in that window dismisses it.
      fireEvent.keyDown(pipDoc, { key: 'Escape' });
      expect(pipDoc.querySelector('[role="tooltip"]')).toBeNull();
      unmount();
    } finally {
      frame.remove();
    }
  });

  it('still portals into the page for a trigger in the page', () => {
    render(
      <HoverCard title="Zoom in">
        <button type="button" aria-label="Zoom in" />
      </HoverCard>,
    );
    hover(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').parentElement).toBe(document.body);
  });
});
