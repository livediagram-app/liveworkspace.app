// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { vi, afterEach, describe, expect, it } from 'vitest';
import { IconButton, tileHint } from './PaletteIconButton';

/** Rests the pointer on a control for as long as a hint waits before it opens. */
const rest = (el: Element) => {
  vi.useFakeTimers();
  fireEvent.pointerEnter(el, { pointerType: 'mouse' });
  act(() => {
    vi.advanceTimersByTime(800);
  });
  vi.useRealTimers();
};

afterEach(cleanup);

const noop = () => {};

// Rest the pointer on a tile and report which hint answered.
function hintOn(button: HTMLElement): string | null {
  rest(button);
  return screen.queryByRole('tooltip')?.dataset.hint ?? null;
}

describe('tileHint', () => {
  it('gives a captioned tile a Tooltip and a caption-less one a hover card', () => {
    expect(tileHint(undefined, false)).toBe('tooltip');
    expect(tileHint(undefined, true)).toBe('hover-card');
  });

  it('lets the caller choose', () => {
    expect(tileHint('tooltip', true)).toBe('tooltip');
    expect(tileHint('hover-card', false)).toBe('hover-card');
  });
});

describe('IconButton hint', () => {
  it('wraps a captioned tile in a layout-neutral Tooltip, not a hover card', () => {
    render(
      <IconButton label="Add square" description="Drop a square." onClick={noop}>
        <svg />
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Add square' });
    expect(button.parentElement?.className).toBe('contents');
    expect(hintOn(button)).toBe('tooltip');
  });

  it('gives a caption-less tile a hover card saying its name, described by what it places', () => {
    render(
      <IconButton label="Add square" description="Drop a square." onClick={noop} hideCaption>
        <svg />
      </IconButton>,
    );
    expect(hintOn(screen.getByRole('button'))).toBe('hover-card');
    expect(screen.getByRole('tooltip').textContent).toBe('Add square');
    const id = screen.getByRole('button').getAttribute('aria-describedby')!;
    expect(document.getElementById(id)?.textContent).toBe('Drop a square.');
  });

  it('gives an icon-picker glyph a Tooltip', () => {
    render(
      <IconButton
        label="Add Cloud"
        description="Drag it."
        onClick={noop}
        hideCaption
        hint="tooltip"
      >
        <svg />
      </IconButton>,
    );
    expect(screen.getByRole('button').parentElement?.className).toBe('contents');
  });

  it('carries no hint while disabled', () => {
    render(
      <IconButton label="Add square" description="Drop a square." onClick={noop} disabled>
        <svg />
      </IconButton>,
    );
    expect(screen.getByRole('button').parentElement?.className).not.toBe('contents');
  });
});

// docs/specs/004-interface-design/touch-targets.md "Keyboard hints": a tile's always-on shortcut letter
// teaches a key, so a touch screen, with no keyboard to press it on, does not draw it.
describe('IconButton shortcut letter', () => {
  it('hides the corner letter on a coarse pointer', () => {
    render(
      <IconButton
        label="Add square"
        description="Drop a square."
        onClick={noop}
        shortcut="R"
        shortcutAlwaysVisible
      >
        <svg />
      </IconButton>,
    );
    const letter = screen
      .getByRole('button', { name: 'Add square' })
      .querySelector('[aria-hidden]:last-child');
    expect(letter?.textContent).toBe('R');
    expect(letter?.className).toMatch(/\bpointer-coarse:hidden\b/);
  });
});
