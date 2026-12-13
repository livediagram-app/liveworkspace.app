// The lists load from their own chunk (lazy-panes.ts ItemsPane, Work Tracker 1791): from Home, a pointer or focus
// reaching the sections, or the phone's sections bar opening its drawer, fetches their code before the press, should
// the page not yet have been idle.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../test/fakeClient';
import { Explorer } from './Explorer';
import { ItemsPane } from './lazy-panes';

function renderHome() {
  const index = createFakeIndex();
  return render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'home' }}
      onNavigate={vi.fn()}
      itemHref={(item) => `https://${item.app}.app/open/${item.id}`}
      onCreate={vi.fn()}
    />,
  );
}

describe('the lists’ code, ahead of a move from Home', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is fetched as a pointer comes over the sections, or focus reaches them', () => {
    const preload = vi.spyOn(ItemsPane, 'preload').mockResolvedValue();
    renderHome();
    const sections = screen.getByRole('complementary', { name: 'Sections' });
    expect(preload).not.toHaveBeenCalled();
    fireEvent.pointerEnter(sections);
    expect(preload).toHaveBeenCalledTimes(1);
    fireEvent.focusIn(sections);
    expect(preload).toHaveBeenCalledTimes(2);
  });

  it('is fetched as the phone’s sections bar opens its drawer', () => {
    const preload = vi.spyOn(ItemsPane, 'preload').mockResolvedValue();
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /^Open Menu, Current:/ }));
    expect(preload).toHaveBeenCalled();
  });
});
