// @vitest-environment jsdom
// Focus back to a popover's anchor, or to the control inside an anchor that is a place (Work Tracker 1988).
import { afterEach, describe, expect, it } from 'vitest';
import { anchorControl, focusControl } from './anchor-focus';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('anchorControl', () => {
  it('is the anchor itself when it is a control', () => {
    document.body.innerHTML = '<button id="b">Tools</button>';
    const b = document.getElementById('b')!;
    expect(anchorControl(b)).toBe(b);
  });

  it('is the control inside a place that holds one', () => {
    document.body.innerHTML = '<div id="p"><span><button id="b">Timer</button></span></div>';
    expect(anchorControl(document.getElementById('p')!)).toBe(document.getElementById('b'));
  });

  it('skips a control taken out of the tab order, and falls back to the place', () => {
    document.body.innerHTML = '<div id="p"><span tabindex="-1">x</span></div>';
    const p = document.getElementById('p')!;
    expect(anchorControl(p)).toBe(p);
  });
});

describe('focusControl', () => {
  it('focuses the control inside the place, and does nothing without an anchor', () => {
    document.body.innerHTML = '<div id="p"><button id="b">Timer</button></div>';
    focusControl(document.getElementById('p'));
    expect(document.activeElement?.id).toBe('b');
    expect(() => focusControl(null)).not.toThrow();
  });
});
