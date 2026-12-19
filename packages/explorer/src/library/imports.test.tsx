// Import from: the host's sources beside New, filed where New would file, and the library sources on Shape Libraries.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { Explorer } from '../explorer/Explorer';
import type { ExplorerView } from '../views';
import type { ImportHost } from './types';

const sources = [
  { id: 'excalidraw', name: 'Excalidraw' },
  { id: 'drawio', name: 'draw.io', libraries: true },
];

function page(view: ExplorerView, imports?: ImportHost) {
  render(
    <Explorer
      app="livediagram"
      client={createFakeIndex({ items: [makeItem(1)] }).client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(i) => `/d/${i.id}`}
      onCreate={vi.fn()}
      heroHidden
      {...(imports ? { imports } : {})}
      shapeLibraries={{
        list: async () => [],
        rename: async () => ({ ok: true }),
        remove: async () => {},
        removeShape: async () => {},
      }}
    />,
  );
}

beforeEach(() => localStorage.clear());

describe('Import from', () => {
  // First in the file: React warns of a missing key once per component, so a later render would hide it.
  it('gives each source its own key, so React raises no key warning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const libraries = sources.map((s) => ({ ...s, libraries: true }));
    page({ kind: 'shape-libraries' }, { sources: libraries, onImport: vi.fn() });
    expect(
      (await screen.findAllByRole('button', { name: 'Import from Excalidraw' })).length,
    ).toBeGreaterThan(0);
    const keyWarnings = error.mock.calls.filter((call) => String(call[0]).includes('unique "key"'));
    error.mockRestore();
    expect(keyWarnings).toEqual([]);
  });

  it('offers only the library sources on Shape Libraries, including its empty state', async () => {
    const onImport = vi.fn();
    page({ kind: 'shape-libraries' }, { sources, onImport });
    expect(await screen.findByText('No shape libraries yet')).toBeTruthy();
    const bars = screen.getAllByRole('toolbar', { name: 'Import from' });
    expect(bars).toHaveLength(2);
    expect(within(bars[0]!).queryByRole('button', { name: 'Import from Excalidraw' })).toBeNull();
    fireEvent.click(within(bars[1]!).getByRole('button', { name: 'Import from draw.io' }));
    expect(onImport).toHaveBeenCalledWith(sources[1], {
      what: 'libraries',
      placement: { folderId: null, teamId: null },
    });
  });

  it('is not there without a host', async () => {
    page({ kind: 'all' });
    expect(await screen.findByRole('heading', { name: 'My Work' })).toBeTruthy();
    expect(screen.queryByRole('toolbar', { name: 'Import from' })).toBeNull();
  });
});
