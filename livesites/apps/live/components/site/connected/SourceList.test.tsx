// @vitest-environment jsdom
// Connect Content's list (docs/specs/050-connected-content/connected-content.md "Connect Content"): the shared 32px
// search over the person's items, left out while there is nothing to search; the shared empty and no-match states.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const items = vi.fn();
vi.mock('@/lib/api/connected', () => ({
  connectedApi: { items: (...a: unknown[]): unknown => items(...a) },
  ConnectedError: class extends Error {},
}));

import { SourceList } from './SourceList';

afterEach(() => {
  cleanup();
  items.mockReset();
});

const row = { itemId: 'd1', name: 'Architecture', app: 'livediagram' };

describe('SourceList', () => {
  it('shows no search with nothing to search, and the kind’s shared empty state', async () => {
    items.mockResolvedValue([]);
    render(<SourceList kind="diagram" ownerId="u1" picked={null} onPick={() => {}} />);
    const title = await screen.findByText('No Diagrams Yet');
    expect(title.closest('[data-empty-state]')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Search Diagrams' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Draw One in livediagram' })).toBeTruthy();
  });

  it('searches at the shared 32px height, and says when the words find nothing', async () => {
    items.mockImplementation((_o: string, _k: string, q: string) =>
      Promise.resolve(q ? [] : [row]),
    );
    render(<SourceList kind="diagram" ownerId="u1" picked={null} onPick={() => {}} />);
    await screen.findByText('Architecture');
    const search = screen.getByRole('textbox', { name: 'Search Diagrams' });
    expect(search.className).toContain('h-8');
    fireEvent.change(search, { target: { value: 'zzz' } });
    await waitFor(() =>
      expect(document.querySelector('[data-empty-state]')?.textContent).toContain('zzz'),
    );
    // The box stays, so the words can be changed.
    expect(screen.getByRole('textbox', { name: 'Search Diagrams' })).toBeTruthy();
  });
});
