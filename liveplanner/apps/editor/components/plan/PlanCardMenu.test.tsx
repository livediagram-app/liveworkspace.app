// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type Item, type PlanBoardSetup } from '@liveplanner/items';
import { PlanCardMenu, PlanCardMenuHost } from './PlanCardMenu';
import type { PlanContextValue } from './PlanContext';

// docs/specs/026-plan/items.md "Trash": a card's menu trashes it, never deletes it for good.
afterEach(cleanup);

// jsdom has no ResizeObserver; the menu measures itself with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

describe('PlanCardMenu', () => {
  it('offers Trash, not Delete, and moves the card there', () => {
    const onTrash = vi.fn();
    render(
      <PlanCardMenu
        at={{ x: 10, y: 10 }}
        title="Ship"
        canEdit
        columns={[]}
        onOpen={vi.fn()}
        onDuplicate={vi.fn()}
        onMove={vi.fn()}
        onTrash={onTrash}
        onArchive={vi.fn()}
        onFlag={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Trash' }));
    expect(onTrash).toHaveBeenCalledOnce();
  });

  // items.md "Merging cards": Merge Into… sits before Trash, an Editor's.
  it('offers Merge Into… before Trash', () => {
    const onMerge = vi.fn();
    render(
      <PlanCardMenu
        at={{ x: 10, y: 10 }}
        title="Ship"
        canEdit
        columns={[]}
        onOpen={vi.fn()}
        onDuplicate={vi.fn()}
        onMove={vi.fn()}
        onTrash={vi.fn()}
        onArchive={vi.fn()}
        onFlag={vi.fn()}
        onMerge={onMerge}
        onClose={vi.fn()}
      />,
    );
    const names = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names.indexOf('Merge Into…') + 1).toBe(names.indexOf('Trash'));
    fireEvent.click(screen.getByRole('button', { name: 'Merge Into…' }));
    expect(onMerge).toHaveBeenCalledOnce();
  });

  it('opens the card’s type from Edit Card Type', () => {
    const onEditType = vi.fn();
    render(
      <PlanCardMenu
        at={{ x: 10, y: 10 }}
        title="Ship"
        canEdit
        columns={[]}
        onOpen={vi.fn()}
        onDuplicate={vi.fn()}
        onMove={vi.fn()}
        onTrash={vi.fn()}
        onArchive={vi.fn()}
        onFlag={vi.fn()}
        onEditType={onEditType}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Card Type' }));
    expect(onEditType).toHaveBeenCalledOnce();
  });

  // docs/specs/013-workspace/share-roles.md: a Participant works on cards (duplicates, moves, flags) and never
  // retires them or changes their type, as the item panel's menu offers it; a Viewer only opens.
  it('gives a Participant Duplicate, Move to and Flag, and a Viewer Open alone', () => {
    const menu = (canEdit: boolean, canRetire: boolean) =>
      render(
        <PlanCardMenu
          at={{ x: 10, y: 10 }}
          title="Ship"
          canEdit={canEdit}
          canRetire={canRetire}
          columns={[{ status: 'done', name: 'Done' }]}
          onOpen={vi.fn()}
          onDuplicate={vi.fn()}
          onMove={vi.fn()}
          onTrash={vi.fn()}
          onArchive={vi.fn()}
          onFlag={vi.fn()}
          onEditType={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    const rows = () => screen.getAllByRole('button').map((b) => b.textContent);
    menu(true, false);
    expect(rows()).toEqual(['Open', 'Duplicate', 'Move to Done', 'Flag']);
    cleanup();
    menu(false, false);
    expect(rows()).toEqual(['Open']);
  });

  it('opens Merge Into… on the card from the host, where the plan offers merging', () => {
    const item = { id: 'i1', type: 'task', key: 1, rev: 1, fields: { title: 'T', status: 'todo' } };
    const startMerge = vi.fn();
    const plan = {
      items: new Map([['i1', item as unknown as Item]]),
      types: ITEM_TYPES,
      startMerge,
    } as unknown as PlanContextValue;
    render(
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={plan}
        setup={{ columns: [] } as unknown as PlanBoardSetup}
        canEdit
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Merge Into…' }));
    expect(startMerge).toHaveBeenCalledWith('i1');
  });

  // docs/specs/026-plan/item-types.md "An item type": Move To never offers a status the card's type leaves out.
  it('offers no column whose status the card’s type leaves out', () => {
    const types = ITEM_TYPES.map((t) =>
      t.id === 'task' ? { ...t, excludedStatuses: ['done'] } : t,
    );
    const item = { id: 'i1', type: 'task', key: 1, rev: 1, fields: { title: 'T', status: 'todo' } };
    const plan = {
      items: new Map([['i1', item as unknown as Item]]),
      types,
    } as unknown as PlanContextValue;
    const setup = {
      columns: [
        { status: 'todo', name: 'To Do' },
        { status: 'doing', name: 'Doing' },
        { status: 'done', name: 'Done' },
      ],
    } as unknown as PlanBoardSetup;
    render(
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={plan}
        setup={setup}
        canEdit
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Move to Doing' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to Done' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Move to To Do' })).toBeNull();
  });

  // docs/specs/026-plan/card-conditions.md "Entry Rules": a state the card can't enter yet stays listed, turned off.
  it('lists a column whose Entry Rules the card misses turned off, saying what it needs', () => {
    const types = ITEM_TYPES.map((t) =>
      t.id === 'task'
        ? {
            ...t,
            fields: [...t.fields, 'f-poc'],
            custom: [{ id: 'f-poc', label: 'POC Needed', kind: 'checkbox' as const }],
            entryConditions: { poc: [{ field: 'f-poc', op: 'ticked' as const }] },
          }
        : t,
    );
    const at = (ticked: boolean) => ({
      id: 'i1',
      type: 'task',
      key: 1,
      rev: 1,
      fields: { title: 'T', status: 'todo', ...(ticked ? { 'f-poc': true } : {}) },
    });
    const setup = {
      columns: [
        { status: 'todo', name: 'To Do' },
        { status: 'poc', name: 'POC' },
      ],
    } as unknown as PlanBoardSetup;
    const onClose = vi.fn();
    const host = (ticked: boolean) => (
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={
          {
            items: new Map([['i1', at(ticked) as unknown as Item]]),
            types,
          } as unknown as PlanContextValue
        }
        setup={setup}
        canEdit
        onClose={onClose}
      />
    );
    const { rerender } = render(host(false));
    const locked = screen.getByText('Move to POC').closest('[aria-disabled]')!;
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Move to POC' })).toBeNull();
    expect(locked.textContent).toContain('(needs POC Needed is ticked)');
    fireEvent.click(locked);
    expect(onClose).not.toHaveBeenCalled();
    rerender(host(true));
    expect(
      screen.getByRole('button', { name: 'Move to POC' }).getAttribute('aria-disabled'),
    ).toBeNull();
  });
});

// docs/specs/026-plan/plan-board.md "All Cards": the one column of an All Cards or Archive board names no state, so a
// card is never moved to it (it would leave every board).
describe('PlanCardMenu on an All Cards or Archive board', () => {
  const item = { id: 'i1', type: 'task', key: 1, rev: 1, fields: { title: 'T', status: 'todo' } };
  const plan = {
    items: new Map([['i1', item as unknown as Item]]),
    types: ITEM_TYPES,
    statusNames: new Map([
      ['todo', 'To Do'],
      ['doing', 'Doing'],
    ]),
  } as unknown as PlanContextValue;
  const host = (setup: PlanBoardSetup) =>
    render(
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={plan}
        setup={setup}
        canEdit
        onClose={vi.fn()}
      />,
    );

  it("offers the plan's states on an All Cards board, never its own column", () => {
    host({
      columns: [{ id: 'all', status: 'all', name: 'All Cards' }],
      allCards: true,
    } as unknown as PlanBoardSetup);
    expect(screen.getByRole('button', { name: 'Move to Doing' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to All Cards' })).toBeNull();
  });

  it('offers no Move to on an Archive board', () => {
    host({
      columns: [{ id: 'archived', status: 'archived', name: 'Archived' }],
      archive: true,
    } as unknown as PlanBoardSetup);
    expect(screen.queryByRole('button', { name: 'Move to Archived' })).toBeNull();
  });
});

// docs/specs/026-plan/plan-board.md "Several cards at once": Select starts select mode, for an Editor and a Participant.
describe('PlanCardMenu Select', () => {
  const item = { id: 'i1', type: 'task', key: 1, rev: 1, fields: { title: 'T', status: 'todo' } };
  const plan = {
    items: new Map([['i1', item as unknown as Item]]),
    types: ITEM_TYPES,
  } as unknown as PlanContextValue;
  const setup = { columns: [] } as unknown as PlanBoardSetup;
  const host = (canEdit: boolean, onSelect?: (id: string) => void) =>
    render(
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={plan}
        setup={setup}
        canEdit={canEdit}
        canRetire={false}
        onClose={vi.fn()}
        {...(onSelect ? { onSelect } : {})}
      />,
    );

  it('offers Select to a Participant, which picks the card', () => {
    const onSelect = vi.fn();
    host(true, onSelect);
    fireEvent.click(screen.getByRole('button', { name: 'Select' }));
    expect(onSelect).toHaveBeenCalledWith('i1');
  });

  it('offers no Select to a Viewer, nor where the board takes no selection', () => {
    host(false, vi.fn());
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull();
    cleanup();
    host(true);
    expect(screen.queryByRole('button', { name: 'Select' })).toBeNull();
  });
});

// docs/specs/012-collaboration/README.md "The card lock": a card somebody else holds gives an Editor Release alone,
// and anyone else Open alone.
describe('PlanCardMenu on a locked card', () => {
  const item = { id: 'i1', type: 'task', key: 1, rev: 1, fields: { title: 'T', status: 'todo' } };
  const holders = [{ id: 'p-ana', name: 'Ana', color: '#2563eb' }];
  const setup = { columns: [{ status: 'doing', name: 'Doing' }] } as unknown as PlanBoardSetup;
  const host = (release?: (holder: string, itemId: string) => void) =>
    render(
      <PlanCardMenuHost
        menu={{ itemId: 'i1', at: { x: 0, y: 0 } }}
        plan={
          {
            items: new Map([['i1', item as unknown as Item]]),
            types: ITEM_TYPES,
            cardLocks: new Map([['i1', holders]]),
            ...(release ? { releaseCardLock: release } : {}),
          } as unknown as PlanContextValue
        }
        setup={setup}
        canEdit
        onClose={vi.fn()}
      />,
    );

  it("gives an Editor the holder's Release", () => {
    const release = vi.fn();
    host(release);
    fireEvent.click(screen.getByRole('menuitem', { name: /Release Ana/ }));
    expect(release).toHaveBeenCalledWith('p-ana', 'i1');
    expect(screen.queryByRole('button', { name: 'Move to Doing' })).toBeNull();
  });

  it('gives anyone else Open alone', () => {
    host();
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move to Doing' })).toBeNull();
  });
});
