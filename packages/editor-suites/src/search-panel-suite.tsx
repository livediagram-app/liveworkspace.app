import type { IndexClient, Item } from '@liveworkspace/index-client';
import { THIS_BROWSER_DESCRIPTION } from '@liveworkspace/workbench/components/primitives/ThisBrowserPill';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ComponentType } from 'react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound } from './bindings';

const track: Mock<(...args: string[]) => void> = vi.fn();
/** The product's telemetry with its events watched. */
export const telemetryMock = async (importOriginal: () => Promise<object>): Promise<object> => ({
  ...(await importOriginal()),
  track,
});

type Listed = { id: string; name: string; localOnly?: boolean };
type PanelProps = {
  items: Listed[];
  folders: Listed[];
  tabs?: { id: string; name: string; elements: [] }[];
  helpItems?: { id: string; title: string; keywords: string; href: string; leaf: string }[];
  workspace?: { client: IndexClient };
  onSelectItem: (id: string) => void;
  onSelectWorkspaceItem?: (item: object) => void;
  onClose: () => void;
};

export type SearchPanelBindings = {
  noun: string;
  SearchPanel: Bound<[props: never], unknown>;
  /** The field's hint, with an item open and outside one. */
  placeholder: { inItem: string; outside: string };
  /** What an empty search names, with an item open and outside one. */
  searched: { inItem: string; outside: string };
};

/** A product's binding of the search panel: its words, its files' kind and its telemetry. */
export function describeSearchPanel({
  noun,
  SearchPanel,
  placeholder: { inItem, outside },
  searched,
}: SearchPanelBindings): void {
  const Panel = ({ items, onSelectItem, ...rest }: PanelProps) =>
    createElement(SearchPanel as unknown as ComponentType<object>, {
      ...rest,
      [`${noun}s`]: items,
      [`onSelect${nounCapitalised(noun)}`]: onSelectItem,
    });
  const search = (value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value } });
  afterEach(() => {
    cleanup();
    track.mockClear();
  });

  describe('SearchPanel', () => {
    it('labels an item kept Offline result, with what it means', () => {
      render(
        <Panel
          items={[
            { id: 'l1', name: 'Workshop notes', localOnly: true },
            { id: 'c1', name: 'Cloud plan' },
          ]}
          folders={[]}
          onSelectItem={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      const local = screen.getByRole('option', { name: /Workshop notes/ });
      expect(local.textContent).toContain('Offline');
      expect(local.textContent).toContain(THIS_BROWSER_DESCRIPTION);
      expect(local.querySelector('a')).toBeNull();
      expect(screen.getByRole('option', { name: /Cloud plan/ }).textContent).not.toContain(
        'Offline',
      );
    });

    it('is a modal dialog that hands focus back to what opened it when it closes', () => {
      const opener = document.createElement('button');
      document.body.appendChild(opener);
      opener.focus();
      const { unmount } = render(
        <Panel items={[]} folders={[]} onSelectItem={vi.fn()} onClose={vi.fn()} />,
      );
      expect(screen.getByRole('dialog', { name: 'Search' }).getAttribute('aria-modal')).toBe(
        'true',
      );
      expect(document.activeElement).toBe(screen.getByPlaceholderText(outside));
      unmount();
      expect(document.activeElement).toBe(opener);
      opener.remove();
    });

    // Work Tracker #63: the index's finds in every app, each with its app's mark and name, never twice.
    it('lists what the index finds in every app under Every App, and opens the one picked', async () => {
      const found = (
        id: string,
        title: string,
        app: Item['app'],
        sharedVia: string | null = null,
      ) => ({ id, title, app, sharedVia, trashedAt: null }) as Item;
      const listItems = vi.fn(async () => ({
        items: [
          found('own', 'Road trip', 'livediagram'),
          found('x1', 'Roadmap', 'liveplanner'),
          found('x2', 'Road show', 'livediagram', 'code-1'),
        ],
        nextCursor: null,
      }));
      const onSelectWorkspaceItem = vi.fn();
      render(
        <Panel
          items={[{ id: 'own', name: 'Road trip' }]}
          folders={[]}
          onSelectItem={vi.fn()}
          workspace={{ client: { listItems } as unknown as IndexClient }}
          onSelectWorkspaceItem={onSelectWorkspaceItem}
          onClose={vi.fn()}
        />,
      );
      fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
        target: { value: ' road ' },
      });
      const group = await screen.findByRole('group', { name: 'Every App' });
      // Every app (no app named), only what the person can open: the index's search view.
      expect(listItems).toHaveBeenCalledWith(
        { view: 'search', q: 'road', limit: 24 },
        expect.objectContaining({ signal: expect.anything() as unknown }),
      );
      const rows = within(group).getAllByRole('option');
      // The item this panel lists itself is not listed again.
      expect(rows.map((r) => r.textContent)).toEqual([
        expect.stringContaining('Roadmap'),
        expect.stringContaining('Road show'),
      ]);
      expect(rows[0]!.textContent).toContain('liveplanner');
      expect(rows[0]!.querySelector('[data-app-mark="liveplanner"]')).not.toBeNull();
      fireEvent.click(rows[1]!);
      expect(onSelectWorkspaceItem).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'x2', app: 'livediagram', sharedVia: 'code-1' }),
      );
    });

    it('keeps the highlight on a row when the results shorten under it', () => {
      const onSelectItem = vi.fn();
      const shown = { folders: [], onSelectItem, onClose: vi.fn() };
      const [first, second] = [
        { id: 'a', name: 'Launch plan' },
        { id: 'b', name: 'Launch notes' },
      ];
      const { rerender } = render(<Panel {...shown} items={[first, second]} />);
      search('launch');
      const field = screen.getByRole('combobox', { name: 'Search' });
      fireEvent.keyDown(field, { key: 'ArrowDown' });
      rerender(<Panel {...shown} items={[first]} />);
      const row = screen.getByRole('option', { name: 'Launch plan' });
      expect(row.getAttribute('aria-selected')).toBe('true');
      expect(field.getAttribute('aria-activedescendant')).toBe(row.id);
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(onSelectItem).toHaveBeenCalledWith('a');
    });

    it('says what it searches, with an item open and outside one', () => {
      const shown = { items: [], folders: [], onSelectItem: vi.fn(), onClose: vi.fn() };
      const { rerender } = render(<Panel {...shown} />);
      search('zzz');
      expect(screen.getByRole('listbox').textContent).toContain(searched.outside);
      rerender(<Panel {...shown} tabs={[]} />);
      expect(screen.getByRole<HTMLInputElement>('combobox').placeholder).toBe(inItem);
      expect(screen.getByRole('listbox').textContent).toContain(searched.inItem);
    });

    it('tells telemetry it opened, what was typed once, and the kind picked', () => {
      const onSelectItem = vi.fn();
      render(
        <Panel
          items={[{ id: 'a', name: 'Retro' }]}
          folders={[]}
          helpItems={[
            { id: 'h', title: 'Retro help', keywords: '', href: '/h', leaf: 'retro-help' },
          ]}
          onSelectItem={onSelectItem}
          onClose={vi.fn()}
        />,
      );
      search('retro');
      fireEvent.click(screen.getByRole('option', { name: 'Retro' }));
      expect(onSelectItem).toHaveBeenCalledWith('a');
      vi.stubGlobal('open', vi.fn());
      fireEvent.click(screen.getByRole('option', { name: 'Retro help' }));
      vi.unstubAllGlobals();
      expect(track.mock.calls).toEqual([
        ['Search', 'Opened'],
        ['Search', 'Searched'],
        ['Search', 'Selected', nounCapitalised(noun)],
        ['UI', 'Opened', 'retro-help'],
      ]);
    });
  });
}
