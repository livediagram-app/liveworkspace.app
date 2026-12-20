// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DashboardSlot, Tab } from '@liveplanner/project';
import { DashboardContext, type DashboardContextValue } from './dashboard-context';
import { DashboardSlotView } from './DashboardSlotView';

// What the slot shows, drawing the slot's own cog where a header with no cog of its own would (slot-menu.ts).
vi.mock('./DashboardSlotContent', async () => {
  const { useSlotSettings } = await import('./slot-menu');
  return { DashboardSlotContent: () => <div>{useSlotSettings()?.cog}</div> };
});

// docs/specs/026-plan/plan-tabs.md "Clearing a slot".
afterEach(cleanup);

function show(slot: DashboardSlot, over: Partial<DashboardContextValue> = {}) {
  const actions = {
    setSlotContent: vi.fn(),
    placeItem: vi.fn(),
    removeSlot: vi.fn(),
    changeDashboard: vi.fn(),
  } as unknown as DashboardContextValue['actions'];
  const value: DashboardContextValue = {
    tabs: [{ id: 't', name: 'Launch', kind: 'board', elements: [] } as unknown as Tab],
    elements: new Map(),
    canEdit: true,
    actions,
    openTab: vi.fn(),
    tabStatus: () => 'loaded',
    retryTab: vi.fn(),
    deleteTab: vi.fn(),
    releaseSheets: vi.fn(() => true),
    ...over,
  };
  render(
    <DashboardContext.Provider value={value}>
      <DashboardSlotView rowId="r" slot={slot} at={{ slot: 0, row: 0, slots: 2 }} />
    </DashboardContext.Provider>,
  );
  return value;
}

const openMenu = () =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Slot Settings' })[0]!);

describe('clearing a slot', () => {
  it('asks whether to delete the tab it showed, and does both when asked', () => {
    const v = show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Slot' }));
    expect(screen.getByText(/Delete the Launch tab too\?/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete the Tab Too' }));
    expect(v.actions.setSlotContent).toHaveBeenCalledWith('s', undefined);
    expect(v.deleteTab).toHaveBeenCalledWith('t');
  });

  it('keeps the tab when asked to', () => {
    const v = show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Slot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep the Tab' }));
    expect(v.actions.removeSlot).toHaveBeenCalledWith('r', 's');
    expect(v.deleteTab).not.toHaveBeenCalled();
  });

  it('clears a note at once, with nothing more to ask', () => {
    const v = show({ id: 's', span: 6, content: { type: 'note', title: 'N', text: '' } });
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Slot' }));
    expect(v.actions.setSlotContent).toHaveBeenCalledWith('s', undefined);
  });
});

// plan-tabs.md "Share roles": a Participant or Viewer looks and opens; nothing reshapes the dashboard.
describe('share roles', () => {
  it('gives an Editor the grip and Add to Slot', () => {
    show({ id: 's', span: 6 }, { beginMove: vi.fn() });
    expect(screen.getByRole('button', { name: 'Move Slot' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add to Slot/ })).toBeTruthy();
  });

  it('gives anyone who may not edit neither, the slot titled Empty Slot with no line under it', () => {
    show({ id: 's', span: 6 }, { canEdit: false });
    expect(screen.queryByRole('button', { name: 'Move Slot' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Add to Slot/ })).toBeNull();
    expect(screen.getByText('Empty Slot')).toBeTruthy();
    expect(screen.queryByText(/waiting|drag it in/)).toBeNull();
  });
});

// plan-tabs.md "Moving a slot" (Work Tracker 1996): the grip sits inside every slot, level with its header row, in a
// gutter its content keeps; never over the slot's border or the gap between slots.
describe('where the grip sits', () => {
  const gripOf = () => screen.getByRole('button', { name: 'Move Slot' });
  const cell = () => document.querySelector<HTMLElement>('[data-dashboard-slot]')!;

  // No negative offset, no translate out of the slot, nothing at its very edge: inside, 4 px in.
  const inside = (grip: HTMLElement) => {
    const c = grip.className;
    expect(c).not.toMatch(/(^|\s)(\[[^\]]*\]:)?-(translate|top|left|right|bottom|m[trblxy]?)-/);
    expect(c).not.toMatch(/\bleft-0\b|\bleft-1\/2\b/);
    expect(c).toMatch(/\bleft-1\b/);
    expect(c).toMatch(/\bw-5\b/);
  };

  it.each([
    [
      'a board tab, on its slim 40 px header',
      { type: 'tab', tabId: 't', of: 'board' },
      'header',
      'h-10',
    ],
    [
      'a sheet tab, on its 40 px header',
      { type: 'tab', tabId: 't', of: 'sheet' },
      'header',
      'h-10',
    ],
    ['a note, on its heading', { type: 'note', title: 'N', text: '' }, 'tile', 'top-4 h-7'],
    ['a title, on its line', { type: 'title', text: 'Q4' }, 'title', 'inset-y-0'],
    [
      'a status card, on its heading',
      { type: 'status', state: 'on-track', text: '' },
      'tile',
      'top-4 h-7',
    ],
  ] as const)('sits inside %s', (_, content, band, box) => {
    show({ id: 's', span: 6, content: content as never }, { beginMove: vi.fn(), tabs: [] });
    const grip = gripOf();
    inside(grip);
    expect(grip.getAttribute('data-grip-band')).toBe(band);
    expect(grip.className).toContain(box);
  });

  it('sits inside an empty slot, where a metric’s glyph row is', () => {
    show({ id: 's', span: 6 }, { beginMove: vi.fn() });
    inside(gripOf());
    expect(gripOf().getAttribute('data-grip-band')).toBe('tile');
  });

  it('sits on a chart’s header and a metric’s glyph row, a field metric’s too', () => {
    const elements = new Map([
      ['g', { id: 'g', type: 'shape', shape: 'plan-view', planView: { view: 'gantt' } }],
      ['m', { id: 'm', type: 'shape', shape: 'plan-view', planView: { view: 'metric:count' } }],
      ['f', { id: 'f', type: 'shape', shape: 'plan-view', planView: { view: 'field:sum:f-cost' } }],
      ['b', { id: 'b', type: 'shape', shape: 'plan-board' }],
    ]) as never;
    for (const [id, band] of [
      ['g', 'header'],
      ['m', 'tile'],
      ['f', 'tile'],
      ['b', 'header'],
    ] as const) {
      show(
        { id: 's', span: 6, content: { type: 'element', elementId: id } },
        {
          beginMove: vi.fn(),
          elements,
        },
      );
      inside(gripOf());
      expect(gripOf().getAttribute('data-grip-band')).toBe(band);
      cleanup();
    }
  });

  it('keeps its gutter on the slot only while it is drawn', () => {
    show({ id: 's', span: 6 }, { beginMove: vi.fn() });
    expect(cell().style.getPropertyValue('--slot-grip')).toBe('1.75rem');
    cleanup();
    show({ id: 's', span: 6 });
    expect(cell().style.getPropertyValue('--slot-grip')).toBe('');
  });

  it('keeps its place on hover, focus and a carry, with a visible focus ring and a finger’s tap area', () => {
    show({ id: 's', span: 6 }, { beginMove: vi.fn() });
    const c = gripOf().className;
    expect(c).toMatch(/\btouch-target\b/);
    expect(c).toContain('focus-visible:ring-2');
    expect(c).toContain('[@media(hover:none)]:opacity-70');
    // Only its look changes with a state, never where it is.
    expect(c).not.toMatch(
      /(hover|focus-visible|active|\[@media\(hover:none\)\]):(left|top|translate|-translate|h-|w-)/,
    );
  });
});

// plan-tabs.md "Sheet Chart": picked, Add to Slot gives way to Choose a Chart; nothing fills the slot until chosen.
describe('a Sheet Chart from Add to Slot', () => {
  it('asks for its sheet and chart first', () => {
    // A slot with a chart's room.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ width: 600, height: 400 }),
    );
    const v = show({ id: 's', span: 6 });
    fireEvent.click(screen.getByRole('button', { name: /Add to Slot/ }));
    fireEvent.click(screen.getByRole('button', { name: /^From a Sheet/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Sheet Chart' }));
    expect(screen.getByRole('heading', { name: 'Sheet' })).toBeTruthy();
    expect(screen.getByText('No sheets in this plan yet.')).toBeTruthy();
    expect(v.actions.placeItem).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('Add a Slot, in the slot’s cog', () => {
  // docs/specs/026-plan/plan-tabs.md "Dashboard tab": a side picked adds a slot or a row there.
  const open = (over: Partial<DashboardContextValue> = {}) => {
    const v = show({ id: 's', span: 6, content: { type: 'note', title: 'N', text: '' } }, over);
    fireEvent.click(screen.getByRole('button', { name: 'Slot Settings' }));
    return v;
  };

  it('offers the four sides, adding a slot beside it or a row above or below, then closes', () => {
    const v = open();
    expect(screen.getByRole('group', { name: 'Add a Slot' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Slot to the Right' }));
    expect(v.actions.changeDashboard).toHaveBeenCalledWith(expect.any(Function), 'DashboardSlot');
    expect(screen.queryByRole('group', { name: 'Add a Slot' })).toBeNull();
  });

  it('adds a row below as a row', () => {
    const v = open();
    fireEvent.click(screen.getByRole('button', { name: 'Add Row Below' }));
    expect(v.actions.changeDashboard).toHaveBeenCalledWith(expect.any(Function), 'DashboardRow');
  });

  it('shows a side it cannot use, saying why, and adds nothing there', () => {
    const v = open({
      fit: {
        keeps: () => false,
        fitOf: () => null,
        allowMove: () => () => true,
      },
    });
    const left = screen.getByRole('button', { name: 'Add Slot to the Left' });
    expect(left.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(left);
    expect(v.actions.changeDashboard).not.toHaveBeenCalled();
  });

  it('is not offered to someone who may not edit', () => {
    show(
      { id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } },
      { canEdit: false },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Slot Settings' }));
    expect(screen.queryByRole('group', { name: 'Add a Slot' })).toBeNull();
  });
});

// plan-tabs.md "Editing": an item has one menu, its cog; no ⋯ beside it.
describe('the slot’s one cog', () => {
  it('is the only menu a slot shows, with no ⋯', () => {
    show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    expect(screen.getAllByRole('button', { name: 'Slot Settings' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Slot Options' })).toBeNull();
  });

  it('opens Configure Slot with its part in place: Open Tab, Add a Slot, Clear Slot and Remove Slot for an Editor', () => {
    const v = show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    openMenu();
    expect(screen.getByRole('dialog', { name: 'Configure Slot' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Slot(?! Settings)/ })).toBeNull();
    expect(screen.getByRole('group', { name: 'Add a Slot' })).toBeTruthy();
    for (const name of ['Clear Slot', 'Remove Slot'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Tab' }));
    expect(v.openTab).toHaveBeenCalledWith('t');
    expect(screen.queryByRole('dialog', { name: 'Configure Slot' })).toBeNull();
  });

  it('gives someone who may not edit Open Tab alone', () => {
    show(
      { id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } },
      { canEdit: false },
    );
    openMenu();
    expect(screen.getByRole('button', { name: 'Open Tab' })).toBeTruthy();
    for (const name of ['Clear Slot', 'Remove Slot'])
      expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('is not shown to someone who may not edit a slot showing no tab', () => {
    show({ id: 's', span: 6, content: { type: 'note', title: 'N', text: '' } }, { canEdit: false });
    expect(screen.queryByRole('button', { name: 'Slot Settings' })).toBeNull();
  });

  it('cancels the question about what goes with the slot', () => {
    const v = show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    openMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Slot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(v.actions.removeSlot).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove Slot' })).toBeTruthy();
  });
});

// docs/specs/012-collaboration/walkthroughs.md "What can be hidden": a filled slot is a widget Hide From Recording
// picks; an empty one carries no mark, so it can't be picked or faded.
describe('Hide From Recording', () => {
  it('marks a filled slot as a widget and leaves an empty one unmarked', () => {
    show({ id: 'full', span: 6, content: { type: 'note', title: 'N', text: '' } });
    expect(
      document.querySelector('[data-dashboard-slot="full"]')?.getAttribute('data-dashboard-widget'),
    ).toBe('full');
    cleanup();
    show({ id: 'empty', span: 6 });
    const empty = document.querySelector('[data-dashboard-slot="empty"]');
    expect(empty).toBeTruthy();
    expect(empty?.hasAttribute('data-dashboard-widget')).toBe(false);
  });
});
