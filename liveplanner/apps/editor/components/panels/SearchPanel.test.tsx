// @vitest-environment jsdom
import { describeSearchPanel } from '@liveworkspace/editor-suites/search-panel-suite';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchPanel } from './SearchPanel';

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/search-panel-suite'));
vi.mock('@/lib/telemetry', async (original) => (await suite()).telemetryMock(original));

describeSearchPanel({
  noun: 'project',
  SearchPanel,
  placeholder: {
    inItem: 'Search plans, tabs, boards, cards, help...',
    outside: 'Search plans, folders, teams, help...',
  },
  searched: {
    inItem: 'plans, tabs, boards, cards, help or blog articles',
    outside: 'plans, folders, help or blog articles',
  },
});

describe('SearchPanel: a card', () => {
  // docs/specs/026-plan/items.md "Archive": an archived card is found, marked, and opens in its panel to restore.
  it('marks an archived card Archived and opens it when picked', () => {
    const card = (id: string, key: number, title: string, archived = false) =>
      ({
        id,
        type: 'task',
        key,
        rank: 'a',
        fields: { title, status: 'todo', ...(archived ? { archived: true } : {}) },
        rev: 1,
        createdAt: 0,
        updatedAt: key,
        createdBy: { id: 'p', name: 'P', color: '#000' },
        updatedBy: { id: 'p', name: 'P', color: '#000' },
      }) as never;
    const onSelectCard = vi.fn();
    render(
      <SearchPanel
        projects={[]}
        folders={[]}
        tabs={[{ id: 't1', name: 'Board', elements: [] }]}
        cards={{
          items: new Map([
            ['i1', card('i1', 1, 'Launch notes', true)],
            ['i2', card('i2', 2, 'Launch day')],
          ]),
        }}
        onSelectProject={vi.fn()}
        onSelectCard={onSelectCard}
        onClose={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), {
      target: { value: 'launch' },
    });
    const live = screen.getByRole('option', { name: /Launch day/ });
    const archived = screen.getByRole('option', { name: /Launch notes/ });
    expect(live.textContent).not.toContain('Archived');
    expect(archived.textContent).toContain('Archived');
    // After the live card.
    expect(live.compareDocumentPosition(archived) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(archived);
    expect(onSelectCard).toHaveBeenCalledWith('i1', null);
  });
});
