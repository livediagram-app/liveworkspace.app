// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, planGlyphPath, type Item, type ItemTypeDef } from '@liveplanner/items';
import { ItemPanel } from './ItemPanel';
import { CardThreadsProvider } from './threads/CardThreadsContext';
import { contextOf, fakeThreads } from './threads/thread-test-kit';
import type { CardThreads as CardThreadsValue } from '@/hooks/plan/useCardThreads';

// The item panel's tabs (docs/specs/026-plan/plan-board.md "Open an item" "Tabs", items.md "History" "Where it
// shows"): the type's own tabs, then Activity on every type, then on a phone Details at the far right; a card opens on
// the type's first tab; history is read only once Activity is picked, which is tracked; every role has the tab.

const env = vi.hoisted(() => ({ mobile: false }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.mobile,
}));
const fetchItemHistory = vi.fn<(...args: unknown[]) => unknown>();
// Each test gives the entries; the read answers them with no visited states.
vi.mock('@/lib/api/item-history', () => ({
  fetchItemHistory: async (...args: unknown[]) => {
    const answer = await fetchItemHistory(...args);
    return Array.isArray(answer) ? { entries: answer, visited: [] } : answer;
  },
}));
const track = vi.fn<(...args: unknown[]) => void>();
vi.mock('@/lib/telemetry', () => ({ track: (...args: unknown[]) => track(...args) }));

beforeEach(() => {
  env.mobile = false;
  fetchItemHistory.mockReset().mockResolvedValue([]);
  track.mockReset();
});
afterEach(cleanup);

const PERSON = { id: 'p', name: 'Sam', color: '#2563eb' };
const card = (type = 'task'): Item => ({
  id: 'item-one',
  type,
  key: 1,
  rank: 'i',
  fields: { title: 'A card' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});

function panel(types: readonly ItemTypeDef[] = ITEM_TYPES, canEdit = true, type = 'task') {
  const noop = vi.fn();
  const threads = {
    ...fakeThreads([]).threads,
    scope: { ownerId: 'o', projectId: 'plan-a', shareCode: null, tabId: null },
  } as unknown as CardThreadsValue;
  const ctx = canEdit
    ? contextOf(threads)
    : contextOf(threads, { canComment: false, isEditor: false });
  render(
    <CardThreadsProvider value={ctx}>
      <ItemPanel
        item={card(type)}
        types={types}
        statuses={[]}
        people={[]}
        labels={new Map()}
        canEdit={canEdit}
        onSave={noop}
        onPatch={noop}
        onType={noop}
        onOpenItem={noop}
        onTrash={noop}
        onDuplicate={noop}
        onFlag={noop}
        onArchive={noop}
        onClose={noop}
        trail={[card(type)]}
        statusNames={new Map()}
      />
    </CardThreadsProvider>,
  );
}

const tabNames = () => screen.getAllByRole('tab').map((t) => t.textContent);
const selected = () => screen.getByRole('tab', { selected: true }).textContent;

describe('the item panel’s tabs', () => {
  it('ends the type’s own tabs with Activity, and opens on the first', () => {
    const tabbed: ItemTypeDef = {
      ...ITEM_TYPES[1],
      id: 'tabbed',
      tabs: [
        { id: 'one', label: 'Overview', fields: ['description'] },
        { id: 'two', label: 'Notes', fields: ['comments'] },
      ],
    };
    panel([tabbed], true, 'tabbed');
    expect(tabNames()).toEqual(['Overview', 'Notes', 'Activity']);
    expect(selected()).toBe('Overview');
  });

  it('gives a type of one tab a bar of two', () => {
    const plain: ItemTypeDef = { ...ITEM_TYPES[1], fields: ['title', 'status', 'description'] };
    panel([plain], true, plain.id);
    expect(tabNames()).toEqual(['Overview', 'Activity']);
  });

  it('on a phone puts Details last, at the far right, and still opens on Overview', () => {
    env.mobile = true;
    panel();
    expect(tabNames()).toEqual(['Overview', 'Activity', 'Details']);
    expect(selected()).toBe('Overview');
    fireEvent.click(screen.getByRole('tab', { name: 'Details' }));
    expect(selected()).toBe('Details');
    expect(document.querySelector('[data-item-meta]')).toBeTruthy();
  });

  it('reads the history only once Activity is picked, tracking it', async () => {
    panel();
    await act(async () => {});
    expect(fetchItemHistory).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Activity' }));
    expect(track).toHaveBeenCalledWith('Plan', 'Toggled', 'ActivityOn');
    await act(async () => {});
    expect(fetchItemHistory).toHaveBeenCalledTimes(1);
    expect(screen.getByText('No activity yet')).toBeTruthy();
    // Picking it again where it already is sends nothing more.
    fireEvent.click(screen.getByRole('tab', { name: 'Activity' }));
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('moves between the tabs with the arrow keys', () => {
    panel();
    const list = screen.getByRole('tablist');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(selected()).toBe('Activity');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(selected()).toBe('Overview');
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    expect(selected()).toBe('Activity');
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(selected()).toBe('Activity');
  });

  it('gives a Viewer the Activity tab, reading as anyone does', async () => {
    panel(ITEM_TYPES, false);
    fireEvent.click(screen.getByRole('tab', { name: 'Activity' }));
    await act(async () => {});
    expect(fetchItemHistory).toHaveBeenCalledTimes(1);
  });
});

// Work Tracker 858: each tab wears its icon (item-types.md "Tab icons"), decorative, before its name; so does the
// Details column's heading, and the phone's Details tab.
describe('tab icons', () => {
  const iconOf = (el: Element) => el.querySelector('svg path')?.getAttribute('d');
  const tabbed: ItemTypeDef = {
    ...ITEM_TYPES[1],
    id: 'tabbed',
    detailsGlyph: 'info',
    tabs: [
      { id: 't-overview', label: 'Overview', fields: ['description'] },
      { id: 't-design', label: 'Design', fields: ['checklist'], glyph: 'code' },
      { id: 't-notes', label: 'Notes', fields: ['comments'] },
    ],
  };

  it('draws each tab’s icon before its name, the defaults where none is chosen, hidden from assistive tech', () => {
    panel([tabbed], true, 'tabbed');
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map(iconOf)).toEqual(
      ['page', 'code', 'kanban', 'clock'].map((g) => planGlyphPath(g)),
    );
    for (const t of tabs) expect(t.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    // The name stays the accessible name.
    expect(screen.getByRole('tab', { name: 'Design' })).toBeTruthy();
    // The Details column's heading wears Details' icon.
    const heading = screen.getByRole('heading', { name: 'Details' });
    expect(iconOf(heading)).toBe(planGlyphPath('info'));
  });

  it('on a phone draws Details’ icon on its tab', () => {
    env.mobile = true;
    panel();
    expect(iconOf(screen.getByRole('tab', { name: 'Details' }))).toBe(planGlyphPath('checklist'));
  });
});

// docs/specs/026-plan/card-conditions.md "Show When": a tab shows only on a card meeting its condition, live, keeping
// its values; Overview always shows; the open tab hidden sends the card back to Overview.
describe('a tab’s Show When', () => {
  const POC: ItemTypeDef = {
    ...ITEM_TYPES[1],
    id: 'poc',
    fields: [...ITEM_TYPES[1].fields, 'f-poc', 'f-plan'],
    custom: [
      { id: 'f-poc', label: 'POC Needed', kind: 'checkbox' },
      { id: 'f-plan', label: 'POC Plan', kind: 'text' },
    ],
    tabs: [
      { id: 't-overview', label: 'Overview', fields: ['description', 'f-poc'] },
      { id: 't-poc', label: 'POC', fields: ['f-plan'], showWhen: { field: 'f-poc', op: 'ticked' } },
    ],
  };
  const pocCard = (fields: Item['fields'], rev = 1): Item => ({
    ...card('poc'),
    rev,
    fields: { title: 'A card', ...fields },
  });
  const view = (item: Item) => {
    const noop = vi.fn();
    const threads = {
      ...fakeThreads([]).threads,
      scope: { ownerId: 'o', projectId: 'plan-a', shareCode: null, tabId: null },
    } as unknown as CardThreadsValue;
    return (
      <CardThreadsProvider value={contextOf(threads)}>
        <ItemPanel
          item={item}
          types={[POC]}
          statuses={[]}
          people={[]}
          labels={new Map()}
          canEdit
          onSave={noop}
          onPatch={noop}
          onType={noop}
          onOpenItem={noop}
          onTrash={noop}
          onDuplicate={noop}
          onFlag={noop}
          onArchive={noop}
          onClose={noop}
          trail={[item]}
          statusNames={new Map()}
        />
      </CardThreadsProvider>
    );
  };

  it('hides the tab until the card meets it, shows it at once, and goes back to Overview when it hides', async () => {
    const { rerender } = render(view(pocCard({ 'f-plan': 'Spike it' })));
    expect(tabNames()).toEqual(['Overview', 'Activity']);
    rerender(view(pocCard({ 'f-plan': 'Spike it', 'f-poc': true }, 2)));
    expect(tabNames()).toEqual(['Overview', 'POC', 'Activity']);
    fireEvent.click(screen.getByRole('tab', { name: 'POC' }));
    expect(selected()).toBe('POC');
    // Its value was kept while hidden.
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'POC Plan' }).value).toBe(
      'Spike it',
    );
    rerender(view(pocCard({ 'f-plan': 'Spike it', 'f-poc': false }, 3)));
    await act(async () => {});
    expect(tabNames()).toEqual(['Overview', 'Activity']);
    expect(selected()).toBe('Overview');
    // Shown again, the card stays on Overview.
    rerender(view(pocCard({ 'f-plan': 'Spike it', 'f-poc': true }, 4)));
    await act(async () => {});
    expect(selected()).toBe('Overview');
  });

  it('shows a tab whose condition’s field is gone on every card', () => {
    const gone: ItemTypeDef = {
      ...POC,
      fields: POC.fields.filter((f) => f !== 'f-poc'),
      custom: POC.custom!.filter((c) => c.id !== 'f-poc'),
      tabs: [POC.tabs![0]!, { ...POC.tabs![1]! }].map((t) => ({
        ...t,
        fields: t.fields.filter((f) => f !== 'f-poc'),
      })),
    };
    panel([gone], true, 'poc');
    expect(tabNames()).toEqual(['Overview', 'POC', 'Activity']);
  });
});
