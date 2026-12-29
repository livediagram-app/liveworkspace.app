// @vitest-environment jsdom
// The Add Section line never covers a frame zoomed far out (docs/specs/004-interface-design/site-editor.md "Sections").
import { describe, expect, it } from 'vitest';
import { BREAKPOINT_WIDTHS } from '@livesites/design/site';
import { ADD_LINE_MIN_FRAME_PX, addLineFits, onHeaderMenu } from './add-line';

const PHONE = BREAKPOINT_WIDTHS.phone;

describe('addLineFits', () => {
  it('shows the line over Desktop at 100% and 15%, and over Phone at 50%', () => {
    expect(addLineFits(1280, 1)).toBe(true);
    expect(addLineFits(1280, 0.15)).toBe(true);
    expect(addLineFits(PHONE, 0.5)).toBe(true);
  });

  it('puts it away at 10%, and over Phone at 25%, where the pill would cover the frame', () => {
    expect(addLineFits(1280, 0.1)).toBe(false);
    expect(addLineFits(PHONE, 0.25)).toBe(false);
    expect(addLineFits(ADD_LINE_MIN_FRAME_PX, 1)).toBe(true);
  });
});

describe('onHeaderMenu', () => {
  it('is true on a header dropdown’s trigger or its links, false elsewhere in the header', () => {
    const drop = document.createElement('div');
    drop.className = 'ls-nav-drop';
    const link = document.createElement('a');
    drop.append(link);
    expect(onHeaderMenu([link, drop, document.body])).toBe(true);
    expect(onHeaderMenu([document.createElement('a'), document.body])).toBe(false);
    expect(onHeaderMenu([])).toBe(false);
  });
});
