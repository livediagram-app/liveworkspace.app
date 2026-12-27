// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onceGone } from './once-gone';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('onceGone', () => {
  it('waits for a field that leaves some frames later, then calls once', () => {
    const field = document.createElement('input');
    document.body.append(field);
    const then = vi.fn();
    onceGone(field, then);
    vi.advanceTimersByTime(100);
    expect(then).not.toHaveBeenCalled();
    field.remove();
    vi.advanceTimersByTime(20);
    expect(then).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('stops waiting for one that stays', () => {
    const field = document.createElement('input');
    document.body.append(field);
    const then = vi.fn();
    onceGone(field, then);
    vi.advanceTimersByTime(3000);
    expect(then).toHaveBeenCalledTimes(1);
  });
});
