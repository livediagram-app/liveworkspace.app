// Show more leaves with the last batch it brings (liveworkspace/docs/specs/004-index/one-explorer.md "Focus when a row
// leaves"): the keyboard goes on to the first card of that batch, not the page's body.
import { fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../ui/Toasts';
import { expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { CARD_BATCH, CardView } from './CardView';
import { ExplorerProvider } from './context';

it('goes on to the first card of the last batch', () => {
  const items = Array.from({ length: CARD_BATCH + 5 }, (_, i) => makeItem(i + 1));
  render(
    <ToastProvider>
      <ExplorerProvider
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'all' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/open/${i.id}`}
        onCreate={vi.fn()}
      >
        <CardView
          folders={[]}
          items={items}
          options={{ showFolder: false }}
          hasMore={false}
          loadingMore={false}
          onLoadMore={vi.fn()}
          resetKey="all"
        />
      </ExplorerProvider>
    </ToastProvider>,
  );
  const more = screen.getByRole('button', { name: 'Show more' });
  more.focus();
  fireEvent.click(more);
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  expect(document.activeElement?.closest('[data-item-card]')?.getAttribute('data-item-card')).toBe(
    items[CARD_BATCH]!.id,
  );
});
