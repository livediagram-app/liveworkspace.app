// @vitest-environment jsdom
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@liveworkspace/ui/toast';
import { LONG_PRESS_MS } from '@liveworkspace/workbench/hooks/ui/useLongPress';
import type { DashboardSlot, Tab } from '@liveplanner/project';
import { DashboardContext, type DashboardContextValue } from './dashboard-context';
import { DashboardSlotView } from './DashboardSlotView';

// docs/specs/026-plan/plan-tabs.md "The slot's menu": a filled slot is the dashboard's widget, and an Editor's
// right-click, long press or Menu key opens the widget menu, whose Customise… opens the slot's cog and whose Remove
// removes the slot at once, with Undo. Anyone else, and an empty slot, has none.
vi.mock('./DashboardSlotContent', async () => {
  const { useSlotSettings } = await import('./slot-menu');
  return {
    DashboardSlotContent: () => (
      <div>
        <span>Slot body</span>
        <button type="button" onContextMenu={(e) => e.preventDefault()}>
          Own menu
        </button>
        {useSlotSettings()?.cog}
      </div>
    ),
  };
});
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTE: DashboardSlot = {
  id: 's',
  span: 6,
  content: { type: 'note', title: 'Plan', text: '' },
};

function show(slot: DashboardSlot, over: Partial<DashboardContextValue> = {}) {
  const undo = vi.fn(() => true);
  const actions = {
    setSlotContent: vi.fn(),
    placeItem: vi.fn(),
    removeSlot: vi.fn(),
    duplicateSlot: vi.fn(),
    changeDashboard: vi.fn(() => undo),
  } as unknown as DashboardContextValue['actions'];
  const value: DashboardContextValue = {
    tabs: [{ id: 't', name: 'Launch', kind: 'board', elements: [] } as unknown as Tab],
    elements: new Map(),
    canEdit: true,
    actions,
    openTab: vi.fn(),
    tabStatus: () => 'loaded',
    retryTab: vi.fn(),
    ...over,
  };
  render(
    <ToastProvider>
      <DashboardContext.Provider value={value}>
        <DashboardSlotView rowId="r" slot={slot} at={{ slot: 0, row: 0, slots: 2 }} />
      </DashboardContext.Provider>
    </ToastProvider>,
  );
  return { value, undo };
}

const body = () => screen.getByText('Slot body');
const menu = () => screen.queryByRole('dialog', { name: 'Widget menu' });

describe("a Dashboard slot's widget menu", () => {
  it('opens on a right-click, naming the slot, the browser menu kept out', async () => {
    show(NOTE);
    const event = createEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    fireEvent(body(), event);
    expect(event.defaultPrevented).toBe(true);
    const open = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(open).getByText('Plan')).toBeTruthy();
    expect(within(open).getByRole('button', { name: 'Customise…' })).toBeTruthy();
    expect(within(open).getByRole('button', { name: 'Remove' })).toBeTruthy();
  });

  it("opens the slot's cog from Customise…", async () => {
    show(NOTE);
    fireEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    fireEvent.click(await screen.findByRole('button', { name: 'Customise…' }));
    expect(
      screen.getAllByRole('button', { name: 'Slot Settings' })[0]!.getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('removes the slot at once, and the toast’s Undo puts it back', async () => {
    const { value, undo } = show(NOTE);
    fireEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(value.actions.changeDashboard).toHaveBeenCalledWith(
      expect.any(Function),
      'DashboardSlot',
      { prune: true },
    );
    expect(await screen.findByText('Removed Plan.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo removing Plan' }));
    expect(undo).toHaveBeenCalledOnce();
  });

  it('removes the slot from the layout it is handed', async () => {
    const { value } = show(NOTE);
    fireEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    const change = vi.mocked(value.actions.changeDashboard).mock.calls[0]![0];
    const layout = {
      rows: [
        {
          id: 'r',
          height: 320,
          slots: [
            { id: 's', span: 6 },
            { id: 'o', span: 6 },
          ],
        },
      ],
    };
    expect(change(layout).rows[0]!.slots.map((s) => s.id)).toEqual(['o']);
  });

  it('opens on a touch long press', () => {
    vi.useFakeTimers();
    show(NOTE);
    fireEvent.pointerDown(body(), {
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 30,
      clientY: 30,
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(menu()).toBeTruthy();
  });

  it('opens from the keyboard with Shift+F10 on a control in the slot', async () => {
    show(NOTE);
    const cog = screen.getAllByRole('button', { name: 'Slot Settings' })[0]!;
    fireEvent.keyDown(cog, { key: 'F10', shiftKey: true });
    expect(await screen.findByRole('dialog', { name: 'Widget menu' })).toBeTruthy();
  });

  it('leaves a right-click something in the slot already took to it', () => {
    show(NOTE);
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Own menu' }));
    expect(menu()).toBeNull();
  });

  it('names a slot showing a tab after its tab', async () => {
    show({ id: 's', span: 6, content: { type: 'tab', tabId: 't', of: 'board' } });
    fireEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    const open = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(open).getByText('Launch')).toBeTruthy();
  });

  // docs/specs/013-workspace/share-roles.md: only an Editor reshapes the dashboard.
  it('offers nothing to anyone who may not edit, the right-click going on as before', () => {
    show(NOTE, { canEdit: false });
    const event = createEvent.contextMenu(body(), { clientX: 30, clientY: 30 });
    fireEvent(body(), event);
    expect(event.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
  });

  it('offers nothing on an empty slot', () => {
    show({ id: 's', span: 6 });
    fireEvent.contextMenu(screen.getByText('Empty Slot'), { clientX: 30, clientY: 30 });
    expect(menu()).toBeNull();
  });
});
