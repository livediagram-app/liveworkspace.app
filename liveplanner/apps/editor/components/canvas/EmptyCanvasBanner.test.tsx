// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FINE_POINTER_MEDIA_QUERY,
  TOUCH_FIRST_MEDIA_QUERY,
} from '@liveworkspace/workbench/lib/responsive';
import { EmptyCanvasBanner } from './EmptyCanvasBanner';

// The empty-canvas card for a Participant or Viewer (liveworkspace/docs/specs/011-workbench/first-edit.md "The
// empty-canvas card"): the shared card with this product's picture and line.

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

// The device's pointers, as the media queries the card asks about answer.
function pointers(matching: readonly string[]) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matching.includes(query) }));
}

describe('EmptyCanvasBanner', () => {
  it("names the empty tab and gives a Viewer the passive line, with the product's picture", () => {
    render(<EmptyCanvasBanner tabId="t" tabName="Tab 1" canAddText={false} />);
    const card = screen.getByRole('region', { name: 'Tab 1 is empty' });
    expect(card.querySelector('svg')).not.toBeNull();
    expect(
      screen.getByText(/The owner can build it out, and your view updates live\./),
    ).toBeTruthy();
  });

  // plan-mode.md "Starting a board": there is no palette in liveplanner, so no line may name one.
  it('tells a Participant to double-click to add text, naming no Palette', () => {
    render(<EmptyCanvasBanner tabId="t" tabName="Tab 1" canAddText />);
    expect(
      screen.getByText('Nothing here yet. Double-click an empty spot to add text.'),
    ).toBeTruthy();
    expect(screen.queryByText(/Palette/)).toBeNull();
  });

  it('tells a Participant on a phone where text can be added from, naming no double-click', () => {
    pointers([TOUCH_FIRST_MEDIA_QUERY]);
    render(<EmptyCanvasBanner tabId="t" tabName="Tab 1" canAddText />);
    expect(
      screen.getByText(
        'Nothing here yet. You can add text to it from a computer, and your view updates live.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Double-click|Palette/)).toBeNull();
  });

  it('tells a tablet with a mouse or trackpad to double-click', () => {
    pointers([TOUCH_FIRST_MEDIA_QUERY, FINE_POINTER_MEDIA_QUERY]);
    render(<EmptyCanvasBanner tabId="t" tabName="Tab 1" canAddText />);
    expect(screen.getByText(/Double-click an empty spot/)).toBeTruthy();
  });

  it("keeps the Viewer's line on a phone", () => {
    pointers([TOUCH_FIRST_MEDIA_QUERY]);
    render(<EmptyCanvasBanner tabId="t" tabName="Tab 1" canAddText={false} />);
    expect(screen.getByText(/The owner can build it out/)).toBeTruthy();
  });
});
