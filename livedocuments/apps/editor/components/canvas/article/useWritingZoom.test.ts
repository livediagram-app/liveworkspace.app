// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { focusLeftForNothing } from './useWritingZoom';

describe('focusLeftForNothing (article-pages.md "Back to the page")', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
  it('is nothing when focus is on nothing or a plain control of the canvas', () => {
    expect(focusLeftForNothing(null)).toBe(true);
    expect(focusLeftForNothing(document.body)).toBe(true);
    const canvas = document.createElement('div');
    canvas.tabIndex = 0;
    document.body.append(canvas);
    expect(focusLeftForNothing(canvas)).toBe(true);
  });
  it('keeps the writing zoom for a field, a menu, a sheet or the writing bar', () => {
    const input = document.createElement('input');
    document.body.append(input);
    expect(focusLeftForNothing(input)).toBe(false);
    for (const role of ['menu', 'dialog', 'listbox', 'toolbar']) {
      const host = document.createElement('div');
      host.setAttribute('role', role);
      const button = document.createElement('button');
      host.append(button);
      document.body.append(host);
      expect(focusLeftForNothing(button)).toBe(false);
    }
  });
});
