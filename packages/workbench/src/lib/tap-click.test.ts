// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLICK_AFTER_TAP_MS, swallowTapClick } from './tap-click';

function click(target: HTMLElement): boolean {
  const pressed = vi.fn();
  target.addEventListener('click', pressed, { once: true });
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  target.removeEventListener('click', pressed);
  return pressed.mock.calls.length > 0;
}

describe('swallowTapClick', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it("stops a finger's click after its lift, once", () => {
    const button = document.body.appendChild(document.createElement('button'));
    swallowTapClick({ pointerType: 'touch' });
    expect(click(button)).toBe(false);
    expect(click(button)).toBe(true);
  });

  it('leaves a mouse and a pen alone', () => {
    const button = document.body.appendChild(document.createElement('button'));
    swallowTapClick({ pointerType: 'mouse' });
    expect(click(button)).toBe(true);
    swallowTapClick({ pointerType: 'pen' });
    expect(click(button)).toBe(true);
  });

  it('gives up when no click comes, so a later tap is never eaten', () => {
    vi.useFakeTimers();
    const button = document.body.appendChild(document.createElement('button'));
    swallowTapClick({ pointerType: 'touch' });
    vi.advanceTimersByTime(CLICK_AFTER_TAP_MS + 1);
    expect(click(button)).toBe(true);
  });

  it('disarms on demand', () => {
    const button = document.body.appendChild(document.createElement('button'));
    swallowTapClick({ pointerType: 'touch' })();
    expect(click(button)).toBe(true);
  });
});
