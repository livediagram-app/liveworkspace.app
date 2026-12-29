// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '@liveworkspace/ui/toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import {
  ITEM_TYPES,
  presetSetup,
  projectBoard,
  type BoardWidgetId,
  type QuickFilter,
} from '@liveplanner/items';
import { PlanBoardHeader } from './PlanBoardHeader';
import { planPalette } from './plan-palette';

// docs/specs/026-plan/board-widgets.md "The board's filter": taking a widget off takes its narrowing off the board's
// filter for everyone, in the same set-up write as the widgets (so neither write undoes the other). "The widget menu":
// Remove says so in a toast whose Undo puts the widget back where it was, with the narrowing it cleared.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
afterEach(cleanup);

function header(initial: BoardWidgetId[]) {
  const onWidgets = vi.fn();
  const onQuick = vi.fn();
  // The editor's own Undo (or Cmd/Ctrl-Z), putting the widgets back as they were, past the toast.
  const restore: { current: (widgets: BoardWidgetId[]) => void } = { current: () => {} };
  // The board as the plan keeps it: each write lands, so Undo reads the widgets as they are by then.
  function Board() {
    const [widgets, setWidgets] = useState(initial);
    const [quick, setQuick] = useState<QuickFilter>({ mine: 'p', type: 'task' });
    restore.current = setWidgets;
    const setup = { ...presetSetup('kanban'), widgets };
    return (
      <PlanBoardHeader
        setup={setup}
        projection={projectBoard(setup, new Map())}
        items={[]}
        types={ITEM_TYPES}
        palette={planPalette('light', {})}
        quick={quick}
        onQuick={onQuick}
        canFilterMine="p"
        canEdit
        selected
        loadFailed={false}
        onWidgets={(next, kept) => {
          onWidgets(next, kept);
          setWidgets(next);
          if (kept) setQuick(kept);
        }}
        onSetup={vi.fn()}
        onOpenItem={vi.fn()}
        onRetry={vi.fn()}
        onReveal={vi.fn()}
        onMoveUnplaced={vi.fn()}
      />
    );
  }
  render(
    <ToastProvider>
      <Board />
    </ToastProvider>,
  );
  return { onWidgets, onQuick, restore };
}

// The widget's menu Remove.
async function removeFromMenu(name: string) {
  fireEvent.contextMenu(screen.getByRole('listitem', { name: `${name} widget` }), {
    clientX: 20,
    clientY: 20,
  });
  const menu = await screen.findByRole('dialog', { name: 'Widget menu' });
  fireEvent.click(within(menu).getByRole('button', { name: 'Remove' }));
}

describe('taking a widget off the board', () => {
  it('hands the filter without its narrowing along with the widgets, in one write', async () => {
    const { onWidgets, onQuick } = header(['mine', 'types', 'count']);
    await removeFromMenu('Only Mine');
    expect(onWidgets).toHaveBeenCalledWith(['types', 'count'], { type: 'task' });
    expect(onQuick).not.toHaveBeenCalled();
  });

  it('leaves the filter alone when the widget narrowed nothing', async () => {
    const { onWidgets } = header(['mine', 'types', 'count']);
    await removeFromMenu('Item Count');
    expect(onWidgets).toHaveBeenCalledWith(['mine', 'types'], undefined);
  });

  it('says so in a toast whose Undo puts the widget back in its place, with its narrowing', async () => {
    const { onWidgets } = header(['mine', 'types', 'count']);
    await removeFromMenu('Only Mine');
    expect(await screen.findByText('Removed Only Mine.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo removing Only Mine' }));
    expect(onWidgets).toHaveBeenLastCalledWith(['mine', 'types', 'count'], {
      mine: 'p',
      type: 'task',
    });
  });

  it('takes a focused widget off with Delete, with the same Undo', async () => {
    const { onWidgets } = header(['mine', 'types', 'count']);
    const count = screen.getByRole('listitem', { name: 'Item Count widget' });
    count.focus();
    fireEvent.keyDown(count, { key: 'Delete' });
    expect(onWidgets).toHaveBeenCalledWith(['mine', 'types'], undefined);
    fireEvent.click(await screen.findByRole('button', { name: 'Undo removing Item Count' }));
    expect(onWidgets).toHaveBeenLastCalledWith(['mine', 'types', 'count'], undefined);
  });

  it('closes the toast once its Undo has put the widget back', async () => {
    header(['mine', 'types', 'count']);
    await removeFromMenu('Only Mine');
    fireEvent.click(await screen.findByRole('button', { name: 'Undo removing Only Mine' }));
    await waitFor(() => expect(screen.queryByText('Removed Only Mine.')).toBeNull(), {
      timeout: 3000,
    });
  });

  it("closes the toast when the editor's Undo puts the widget back instead", async () => {
    const { restore } = header(['mine', 'types', 'count']);
    await removeFromMenu('Only Mine');
    expect(await screen.findByText('Removed Only Mine.')).toBeTruthy();
    act(() => restore.current(['mine', 'types', 'count']));
    await waitFor(() => expect(screen.queryByText('Removed Only Mine.')).toBeNull(), {
      timeout: 3000,
    });
  });

  it('keeps the toast while the widget stays off, whatever else changes', async () => {
    const { restore } = header(['mine', 'types', 'count']);
    await removeFromMenu('Only Mine');
    expect(await screen.findByText('Removed Only Mine.')).toBeTruthy();
    act(() => restore.current(['types']));
    expect(screen.getByText('Removed Only Mine.')).toBeTruthy();
  });
});
