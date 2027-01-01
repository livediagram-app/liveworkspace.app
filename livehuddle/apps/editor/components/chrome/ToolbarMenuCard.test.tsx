// @vitest-environment jsdom
// The menu card beside a strip with nothing left to give (docs/specs/007-editor/toolbar-layout.md "The tab's name",
// Work Tracker 2181): the logo's wordmark goes.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToolbarMenuCard } from './ToolbarMenuCard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const formBeside = (stripLeft: number, inline = false) => {
  document.body.innerHTML = '<div data-toolbar-palette=""><div data-tour-id="palette"></div></div>';
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.dataset.tourId === 'palette'
      ? new DOMRect(stripLeft, 12, 300, 46)
      : new DOMRect(12, 12, 145, 46);
  });
  render(
    <ToolbarMenuCard inline={inline}>
      <button>Explorer</button>
    </ToolbarMenuCard>,
  );
  return screen.getByRole('button', { name: 'Explorer' }).parentElement!.dataset.menuForm;
};

describe('ToolbarMenuCard', () => {
  it('is whole with room, and bare where the strip reaches over it', () => {
    expect(formBeside(200)).toBe('full');
    cleanup();
    vi.restoreAllMocks();
    expect(formBeside(120)).toBe('bare');
  });

  it('never steps down inside a phone’s row', () => {
    expect(formBeside(120, true)).toBe('full');
  });
});
