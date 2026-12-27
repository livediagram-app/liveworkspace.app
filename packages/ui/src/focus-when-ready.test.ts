// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusWhenReady } from './focus-when-ready';

let field: HTMLInputElement;
beforeEach(() => {
  vi.useFakeTimers();
  field = document.createElement('input');
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('focusWhenReady', () => {
  it('focuses at once what can take it', () => {
    document.body.append(field);
    focusWhenReady(() => field);
    expect(document.activeElement).toBe(field);
  });

  it('waits for a field that is still disabled', () => {
    field.disabled = true;
    document.body.append(field);
    focusWhenReady(() => field);
    vi.advanceTimersByTime(100);
    expect(document.activeElement).toBe(document.body);
    field.disabled = false;
    vi.advanceTimersByTime(20);
    expect(document.activeElement).toBe(field);
  });

  it('is not taken in by a disabled field that still reads as focused', () => {
    document.body.append(field);
    field.focus();
    field.disabled = true;
    const active = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(field);
    focusWhenReady(() => field);
    active.mockRestore();
    field.blur();
    field.disabled = false;
    vi.advanceTimersByTime(20);
    expect(document.activeElement).toBe(field);
  });

  it('waits for one that is not drawn yet, in place of the control that goes', () => {
    const pressed = document.createElement('button');
    document.body.append(pressed);
    pressed.focus();
    let drawn: HTMLInputElement | null = null;
    focusWhenReady(() => drawn);
    vi.advanceTimersByTime(100);
    pressed.remove();
    document.body.append(field);
    drawn = field;
    vi.advanceTimersByTime(20);
    expect(document.activeElement).toBe(field);
  });

  it('gives way once something else has taken focus', () => {
    const other = document.createElement('button');
    field.disabled = true;
    document.body.append(field, other);
    focusWhenReady(() => field);
    other.focus();
    field.disabled = false;
    vi.advanceTimersByTime(100);
    expect(document.activeElement).toBe(other);
  });

  it('stops trying after a second', () => {
    const target = vi.fn(() => null);
    focusWhenReady(target);
    vi.advanceTimersByTime(3000);
    const calls = target.mock.calls.length;
    vi.advanceTimersByTime(3000);
    expect(target).toHaveBeenCalledTimes(calls);
  });
});
