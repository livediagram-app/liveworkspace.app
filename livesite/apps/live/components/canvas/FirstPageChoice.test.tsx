// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FirstPageChoice } from './FirstPageChoice';

// docs/specs/007-editor/pages-mode.md "Page kinds": the first page's own choice.
afterEach(() => cleanup());

describe('FirstPageChoice', () => {
  it('offers the Wireframe card alone, the arrow keys keeping focus on it', () => {
    render(<FirstPageChoice zoom={1} onChoose={vi.fn()} />);
    const cards = screen.getAllByRole('button');
    expect(cards).toHaveLength(1);
    expect(cards[0]!.textContent).toContain('Wireframe');
    cards[0]!.focus();
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      fireEvent.keyDown(cards[0]!, { key });
      expect(document.activeElement).toBe(cards[0]);
    }
  });

  it('turns to Choose a Device for a wireframe, and back', () => {
    // docs/specs/007-editor/wireframe-pages.md "Choosing the device".
    const onChoose = vi.fn();
    render(<FirstPageChoice zoom={1} onChoose={onChoose} />);
    fireEvent.click(screen.getByRole('button', { name: /Wireframe/ }));
    expect(screen.getByText('Choose a Device')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /All Kinds/ }));
    expect(screen.getByText('What Is This Page For?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Wireframe/ }));
    fireEvent.click(document.querySelector('[data-device-tile="android"]')!);
    expect(onChoose).toHaveBeenCalledWith('wireframe', 'android');
  });

  it('is its own scroll box, capped to the window, so the back bar pins to its top', () => {
    // Without one the sticky All Kinds bar pinned to the editor's frame, outside the canvas's transform,
    // and floated over the device tiles.
    render(<FirstPageChoice zoom={1} onChoose={vi.fn()} />);
    const card = document.querySelector('[data-first-page-choice]')!;
    expect(card.className).toContain('overflow-y-auto');
    expect(card.className).toContain('max-h-[max(12rem,calc(100dvh-20rem))]');
    expect(card.className).toContain('w-[min(420px,calc(100vw-1.5rem))]');
  });
});
