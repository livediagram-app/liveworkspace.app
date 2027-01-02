// @vitest-environment jsdom

// The category list down a gallery's side (the gallery pickers' rail and livedocuments's layout gallery): one
// category chosen at a time, its count beside its name, the arrow keys moving between them and Right handing the
// keyboard on, and a disabled rail marking none chosen.

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CategoryRail } from './CategoryRail';

afterEach(cleanup);

const categories = [
  { id: 'intro', label: 'Intro', count: 9 },
  { id: 'agenda', label: 'Agenda', count: 7 },
  { id: 'closing', label: 'Closing' },
];
const button = (name: RegExp) =>
  within(screen.getByRole('navigation', { name: 'Categories' })).getByRole('button', { name });

describe('CategoryRail', () => {
  it('marks the chosen category current, shows counts where given, and chooses on a press', () => {
    const onChoose = vi.fn();
    render(
      <CategoryRail
        categories={categories}
        value="agenda"
        onChoose={onChoose}
        ariaLabel="Categories"
      />,
    );
    expect(button(/^Agenda\s*7$/).getAttribute('aria-current')).toBe('true');
    expect(button(/^Intro\s*9$/).getAttribute('aria-current')).toBeNull();
    expect(button(/^Closing$/).textContent).toBe('Closing');
    fireEvent.click(button(/^Intro/));
    expect(onChoose).toHaveBeenCalledWith('intro');
  });

  it('draws an icon before the name where one is given, never read aloud', () => {
    render(
      <CategoryRail
        categories={[{ id: 'a', label: 'Dates', count: 4, icon: <svg data-icon="" /> }]}
        value="a"
        onChoose={vi.fn()}
        ariaLabel="Categories"
      />,
    );
    const icon = button(/^Dates\s*4$/).querySelector('[data-icon]');
    expect(icon?.closest('[aria-hidden]')).toBeTruthy();
  });

  it('moves between categories with Up, Down, Home and End, and hands Right on', () => {
    const onRight = vi.fn();
    render(
      <CategoryRail
        categories={categories}
        value="intro"
        onChoose={vi.fn()}
        ariaLabel="Categories"
        onRight={onRight}
      />,
    );
    const intro = button(/^Intro/);
    intro.focus();
    fireEvent.keyDown(intro, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(intro);
    fireEvent.keyDown(intro, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(button(/^Agenda/));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(button(/^Closing/));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(button(/^Closing/));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(intro);
    fireEvent.keyDown(intro, { key: 'ArrowRight' });
    expect(onRight).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(intro, { key: 'a' });
    expect(document.activeElement).toBe(intro);
  });

  it('ignores keys while nothing in it has focus, and Right with nowhere to go', () => {
    render(
      <CategoryRail
        categories={categories}
        value="intro"
        onChoose={vi.fn()}
        ariaLabel="Categories"
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Categories' });
    fireEvent.keyDown(nav, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(document.body);
    button(/^Intro/).focus();
    fireEvent.keyDown(button(/^Intro/), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(button(/^Intro/));
  });

  it('dims every category and marks none chosen while disabled', () => {
    render(
      <CategoryRail
        categories={categories}
        value="intro"
        onChoose={vi.fn()}
        ariaLabel="Categories"
        disabled
      />,
    );
    expect(button(/^Intro/)).toHaveProperty('disabled', true);
    expect(button(/^Intro/).getAttribute('aria-current')).toBeNull();
  });
});
