// @vitest-environment jsdom
// A press on the frame takes the keys back from a panel or the Pages sidebar (site-editor.md "Keyboard").
import { afterEach, describe, expect, it } from 'vitest';
import { releaseFocus } from './SiteFrame';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('releaseFocus', () => {
  it('blurs a sidebar row that held focus, so Escape and Delete reach the canvas', () => {
    const row = document.createElement('button');
    const frame = document.createElement('div');
    document.body.append(row, frame);
    row.focus();
    releaseFocus(frame);
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves focus inside the frame where it is', () => {
    const frame = document.createElement('div');
    const inner = document.createElement('button');
    frame.append(inner);
    document.body.append(frame);
    inner.focus();
    releaseFocus(frame);
    expect(document.activeElement).toBe(inner);
  });
});
