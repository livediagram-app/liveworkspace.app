// @vitest-environment jsdom
// Capturing part of the screen (feedback.md): the drag, the size, the toolbar's order and the keys.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AreaPicker, areaBetween } from './AreaPicker';
import { FEEDBACK_UI_ATTR } from './capture';

function setup() {
  const onUse = vi.fn();
  const onWholeScreen = vi.fn();
  const onCancel = vi.fn();
  render(<AreaPicker onUse={onUse} onWholeScreen={onWholeScreen} onCancel={onCancel} />);
  const surface = document.querySelector('[data-feedback-area-surface]')!;
  const drag = (a: [number, number], b: [number, number]) => {
    fireEvent.pointerDown(surface, { button: 0, clientX: a[0], clientY: a[1], pointerId: 1 });
    fireEvent.pointerMove(surface, { clientX: b[0], clientY: b[1], pointerId: 1 });
    fireEvent.pointerUp(surface, { clientX: b[0], clientY: b[1], pointerId: 1 });
  };
  return { onUse, onWholeScreen, onCancel, drag, surface };
}

describe('areaBetween', () => {
  it('is the same whichever way the drag went, kept inside the window', () => {
    const view = { width: 500, height: 400 };
    expect(areaBetween({ x: 50, y: 60 }, { x: 10, y: 20 }, view)).toEqual({
      x: 10,
      y: 20,
      width: 40,
      height: 40,
    });
    expect(areaBetween({ x: -20, y: 390 }, { x: 600, y: 900 }, view)).toEqual({
      x: 0,
      y: 390,
      width: 500,
      height: 10,
    });
  });
});

describe('AreaPicker', () => {
  it('lays a toolbar on one line: the hint, then Cancel, Whole Screen and Use This Area', () => {
    setup();
    const bar = screen.getByRole('toolbar', { name: 'Capture' });
    expect(bar.className).toContain('whitespace-nowrap');
    expect(bar.className).toContain('flex-nowrap');
    expect([...bar.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Cancel',
      'Whole Screen',
      'Use This Area',
    ]);
    expect(bar.textContent).toContain('Drag to choose an area. Text in it is blocked out.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Use This Area' }).disabled).toBe(
      true,
    );
    // Its own UI is never drawn.
    expect(document.querySelector(`[${FEEDBACK_UI_ATTR}]`)).not.toBeNull();
  });

  it('chooses the dragged area, shows its size, and uses it', async () => {
    const { drag, onUse } = setup();
    drag([100, 80], [400, 340]);
    expect(await screen.findByText('300 × 260')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use This Area' }));
    expect(onUse).toHaveBeenCalledWith({ x: 100, y: 80, width: 300, height: 260 });
  });

  it('chooses nothing for a press without a drag, or another button', () => {
    const { drag, surface } = setup();
    drag([100, 100], [104, 300]);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Use This Area' }).disabled).toBe(
      true,
    );
    fireEvent.pointerDown(surface, { button: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(surface, { clientX: 300, clientY: 300 });
    expect(document.querySelector('[data-feedback-area]')).toBeNull();
    fireEvent.pointerCancel(surface);
  });

  it('takes the whole screen, cancels, and answers Escape and Enter', () => {
    const { drag, onUse, onWholeScreen, onCancel } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    expect(onWholeScreen).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onUse).not.toHaveBeenCalled();
    drag([10, 10], [60, 60]);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onUse).toHaveBeenCalledWith({ x: 10, y: 10, width: 50, height: 50 });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('puts the size over the frame when the frame reaches the foot', async () => {
    const { drag } = setup();
    drag([10, 600], [200, 760]);
    const label = await screen.findByText('190 × 160');
    expect(Number.parseFloat(label.style.top)).toBeLessThan(600);
  });
});
