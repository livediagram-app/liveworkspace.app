// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Item, ItemFieldId, ItemTypeDef } from '@liveplanner/items';
import { ItemPanel } from './ItemPanel';
import { CardThreadsProvider } from './threads/CardThreadsContext';
import { contextOf, fakeThreads } from './threads/thread-test-kit';
import type { CardThreads as CardThreadsValue } from '@/hooks/plan/useCardThreads';

// A built-in value the card's type doesn't offer (docs/specs/026-plan/plan-board.md "A built-in value its type doesn't
// offer", Work Tracker 1616): a Priority Plan AI wrote before it put fields on the type first. Its Details row says it
// is not the type's field; an Editor's Add to {Type} turns the field on for the type.

vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/api/item-history', () => ({
  fetchItemHistory: () => Promise.resolve({ entries: [], visited: [] }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(cleanup);

const STORY: ItemTypeDef = {
  id: 'story',
  label: 'Story',
  newTitle: 'Story',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'status', 'description', 'assignee'],
};
const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const CARD: Item = {
  id: 'item-one',
  type: 'story',
  key: 1,
  rank: 'i',
  fields: { title: 'Sign up', priority: 'high' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
};

function panel(item: Item, onOfferField?: (field: ItemFieldId) => void) {
  const threads = {
    ...fakeThreads([]).threads,
    scope: { ownerId: 'o', projectId: 'plan-a', shareCode: null, tabId: null },
  } as unknown as CardThreadsValue;
  render(
    <CardThreadsProvider value={contextOf(threads)}>
      <ItemPanel
        item={item}
        types={[STORY]}
        statuses={[]}
        people={[]}
        labels={new Map()}
        canEdit
        canRetire={!!onOfferField}
        onSave={vi.fn()}
        onPatch={vi.fn()}
        onType={vi.fn()}
        onOpenItem={vi.fn()}
        onTrash={vi.fn()}
        onDuplicate={vi.fn()}
        onFlag={vi.fn()}
        onArchive={vi.fn()}
        onClose={vi.fn()}
        trail={[item]}
        statusNames={new Map()}
        onOfferField={onOfferField}
      />
    </CardThreadsProvider>,
  );
}

const priorityRow = () => document.querySelector<HTMLElement>('[data-item-field="priority"]')!;

describe('a built-in value its type doesn’t offer', () => {
  it('says so under its Details row, and an Editor adds the field to the type', () => {
    const offer = vi.fn();
    panel(CARD, offer);
    const row = within(priorityRow());
    expect(row.getByText('Not a Story field')).toBeTruthy();
    fireEvent.click(row.getByRole('button', { name: 'Add to Story' }));
    expect(offer).toHaveBeenCalledWith('priority');
  });

  it('shows a Participant or a Viewer the line without the button', () => {
    panel(CARD);
    const row = within(priorityRow());
    expect(row.getByText('Not a Story field')).toBeTruthy();
    expect(row.queryByRole('button', { name: /Add to/ })).toBeNull();
  });

  it('marks no field the type offers', () => {
    panel({ ...CARD, fields: { title: 'Sign up', assignee: PERSON } }, vi.fn());
    expect(screen.queryByText('Not a Story field')).toBeNull();
    expect(document.querySelector('[data-unoffered-field]')).toBeNull();
  });
});
