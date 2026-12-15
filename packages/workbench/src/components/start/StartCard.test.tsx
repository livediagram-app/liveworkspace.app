// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StartCardGrid } from './StartCard';

const PALETTE = {
  surface: '#ffffff',
  border: '#dddddd',
  column: '#f4f4f4',
  text: '#111111',
  muted: '#555555',
  focus: '#3366ff',
};
const CARDS = [
  { id: 'blank-article', name: 'Blank Article', line: 'Writing.', picture: null },
  { id: 'blank-slide-deck', name: 'Blank Slide Deck', line: 'Slides.', picture: null },
];
const card = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}:`) });

// A start-first link's card (Work Tracker 1831): held in the accent's border and ring, its neighbours as they were.
describe('a pointed-out start card', () => {
  it('wears the accent where it is named, and only there', () => {
    render(
      <StartCardGrid
        cards={CARDS}
        palette={PALETTE}
        cascade={false}
        onChoose={vi.fn()}
        pointed="blank-slide-deck"
      />,
    );
    const on = card('Blank Slide Deck');
    expect(on.hasAttribute('data-start-pointed')).toBe(true);
    expect(on.className).toContain(' ring-2 ring-[var(--start-accent)]');
    // The class's accent border, not the palette's inline one.
    expect(on.style.borderColor).toBe('');
    const off = card('Blank Article');
    expect(off.hasAttribute('data-start-pointed')).toBe(false);
    expect(off.className).not.toContain(' ring-2 ');
    expect(off.style.borderColor).toBe('rgb(221, 221, 221)');
  });

  it('points out nothing by default', () => {
    render(<StartCardGrid cards={CARDS} palette={PALETTE} cascade={false} onChoose={vi.fn()} />);
    expect(document.querySelector('[data-start-pointed]')).toBeNull();
  });
});
