// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveplanner/project';
import {
  ITEM_TYPES,
  presetSetup,
  statusColumn,
  type Item,
  type ItemTypeCatalogue,
} from '@liveplanner/items';

const presetTaskType = () => ITEM_TYPES.find((t) => t.id === 'task')!;
import { useMergeDuplicateStatuses } from './useMergeDuplicateStatuses';

// docs/specs/026-plan/plan-board.md "One name, one state": two states of one name merge into the first.
const board = (id: string, columns: ReturnType<typeof statusColumn>[]) => ({
  id,
  type: 'shape',
  shape: 'plan-board',
  x: 0,
  y: 0,
  width: 800,
  height: 400,
  planBoard: { ...presetSetup('kanban'), columns },
});
const tabs = [
  { id: 't1', name: 'A', elements: [board('b1', [statusColumn('todo', 'To Do')])] },
  { id: 't2', name: 'B', elements: [board('b2', [statusColumn('todo~ab12', 'To do')])] },
] as unknown as Tab[];
const card = (id: string, status: string) =>
  [id, { id, fields: { status } } as unknown as Item] as const;
const items = new Map([card('c1', 'todo~ab12'), card('c2', 'todo')]);

function run(enabled: boolean, itemsReady = true) {
  const tickTabs = vi.fn<Parameters<typeof useMergeDuplicateStatuses>[0]['tickTabs']>();
  const writeQuiet = vi.fn(async () => true);
  renderHook(() =>
    useMergeDuplicateStatuses({ tabs, enabled, itemsReady, items, tickTabs, writeQuiet }),
  );
  return { tickTabs, writeQuiet };
}

describe('useMergeDuplicateStatuses', () => {
  it('takes boards and cards to the first state of the name, once', () => {
    const { tickTabs, writeQuiet } = run(true);
    expect(tickTabs).toHaveBeenCalledOnce();
    const next = tickTabs.mock.calls[0]![0](tabs);
    const second = next[1]!.elements[0] as unknown as {
      planBoard: { columns: { status: string }[] };
    };
    expect(second.planBoard.columns.map((c) => c.status)).toEqual(['todo']);
    expect(next[0]).toBe(tabs[0]);
    expect(writeQuiet).toHaveBeenCalledWith({
      kind: 'patches',
      patches: [{ id: 'c1', patch: { set: { status: 'todo' } } }],
    });
  });

  it('waits for edit rights and the cards', () => {
    expect(run(false).tickTabs).not.toHaveBeenCalled();
    expect(run(true, false).tickTabs).not.toHaveBeenCalled();
  });

  // A Plan template's example cards are written just after its tabs land, so the boards have merged before they
  // arrive: they still go to the kept state (Team Retro added beside a Kanban, its Actions board's To Do).
  it('moves a card that arrives in a merged state later', () => {
    const tickTabs = vi.fn<Parameters<typeof useMergeDuplicateStatuses>[0]['tickTabs']>();
    const writeQuiet = vi.fn(async () => true);
    const { rerender } = renderHook(
      (p: { tabs: Tab[]; items: Map<string, Item> }) =>
        useMergeDuplicateStatuses({ ...p, enabled: true, itemsReady: true, tickTabs, writeQuiet }),
      { initialProps: { tabs, items } },
    );
    const mergedTabs = tickTabs.mock.calls[0]![0](tabs);
    writeQuiet.mockClear();
    const kept = new Map([card('c1', 'todo'), card('c2', 'todo')]);
    rerender({ tabs: mergedTabs, items: kept });
    expect(writeQuiet).not.toHaveBeenCalled();
    rerender({ tabs: mergedTabs, items: new Map([...kept, card('c3', 'todo~ab12')]) });
    expect(writeQuiet).toHaveBeenCalledWith({
      kind: 'patches',
      patches: [{ id: 'c3', patch: { set: { status: 'todo' } } }],
    });
  });

  // The template's type joined its board's own To Do before the merge: it takes the kept one.
  it("takes a card type's merged state to the kept one", () => {
    const tickTabs = vi.fn<Parameters<typeof useMergeDuplicateStatuses>[0]['tickTabs']>();
    const quietTypes =
      vi.fn<NonNullable<Parameters<typeof useMergeDuplicateStatuses>[0]['quietTypes']>>();
    const catalogue = {
      version: 1,
      types: [{ ...presetTaskType(), statuses: ['todo~ab12', 'todo'] }],
    } as unknown as ItemTypeCatalogue;
    const { rerender } = renderHook(
      (p: { tabs: Tab[] }) =>
        useMergeDuplicateStatuses({
          ...p,
          items,
          enabled: true,
          itemsReady: true,
          tickTabs,
          writeQuiet: async () => true,
          catalogue,
          quietTypes,
        }),
      { initialProps: { tabs } },
    );
    rerender({ tabs: tickTabs.mock.calls[0]![0](tabs) });
    expect(quietTypes).toHaveBeenCalledOnce();
    const next = quietTypes.mock.calls[0]![0](catalogue)!;
    expect(next.types[0]!.statuses).toEqual(['todo']);
  });

  // A board placed before one whose cards' type names only its own To Do (a Kanban picked on the first tab beside an
  // imported Trello board): the type takes the kept state, saved first, then the cards move, never refused.
  it('saves the card type before it moves the cards', async () => {
    const tickTabs = vi.fn<Parameters<typeof useMergeDuplicateStatuses>[0]['tickTabs']>();
    const writeQuiet = vi.fn(async () => true);
    let saved!: () => void;
    const quietTypes = vi.fn<
      NonNullable<Parameters<typeof useMergeDuplicateStatuses>[0]['quietTypes']>
    >(
      () =>
        new Promise<boolean>((resolve) => {
          saved = () => resolve(true);
        }),
    );
    const catalogue = {
      version: 1,
      types: [{ ...presetTaskType(), statuses: ['todo~ab12'] }],
    } as unknown as ItemTypeCatalogue;
    renderHook(() =>
      useMergeDuplicateStatuses({
        tabs,
        items,
        enabled: true,
        itemsReady: true,
        tickTabs,
        writeQuiet,
        catalogue,
        quietTypes,
      }),
    );
    expect(quietTypes).toHaveBeenCalledOnce();
    expect(quietTypes.mock.calls[0]![0](catalogue)!.types[0]!.statuses).toEqual(['todo']);
    expect(writeQuiet).not.toHaveBeenCalled();
    await act(async () => saved());
    expect(writeQuiet).toHaveBeenCalledOnce();
    expect(writeQuiet).toHaveBeenCalledWith({
      kind: 'patches',
      patches: [{ id: 'c1', patch: { set: { status: 'todo' } } }],
    });
  });
});
