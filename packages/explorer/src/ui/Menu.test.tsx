import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { ConfirmDialog, Dialog } from '@liveworkspace/ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuActionRow, PortalMenu, placeMenu } from './Menu';
import { loadMenuSheetDrag } from './menu-sheet-drag-loader';
import { ToastProvider, useToast, type ToastApi } from './Toasts';

// A 1280 x 720 window, the e2e suite's Desktop Chrome, and a 224 px wide menu (w-56).
const VIEW = { width: 1280, height: 720 };
const trigger = (top: number) => ({ top, bottom: top + 28, right: 609 });

describe('placeMenu', () => {
  it('opens below its trigger, right edges aligned', () => {
    expect(placeMenu(trigger(100), { width: 224, height: 300 }, VIEW)).toEqual({
      left: 385,
      top: 132,
    });
  });

  it('opens upward when there is no room below', () => {
    expect(placeMenu(trigger(600), { width: 224, height: 300 }, VIEW)).toEqual({
      left: 385,
      top: 296,
    });
  });

  // The Explorer's flaky e2e: a card's 420 px menu from a trigger at 374 px ran off the bottom, so its last verb
  // (Delete) could not be reached.
  it('slides up over its trigger until its last row is on screen when it fits on neither side', () => {
    const at = placeMenu({ top: 346, bottom: 374, right: 609 }, { width: 224, height: 420 }, VIEW);
    expect(at).toEqual({ left: 385, top: 292 });
    expect(at.top + 420).toBeLessThanOrEqual(VIEW.height - 8);
  });

  it('keeps to the window and scrolls when taller than it', () => {
    expect(placeMenu(trigger(100), { width: 224, height: 900 }, VIEW)).toEqual({
      left: 385,
      top: 8,
      maxHeight: 704,
    });
  });

  it('stays inside the side margins, measuring 224 px before it has a width', () => {
    expect(placeMenu({ top: 10, bottom: 38, right: 40 }, { width: 0, height: 0 }, VIEW)).toEqual({
      left: 8,
      top: 42,
    });
    expect(
      placeMenu({ top: 10, bottom: 38, right: 2000 }, { width: 224, height: 0 }, VIEW).left,
    ).toBe(1048);
  });
});

describe('PortalMenu', () => {
  afterEach(() => vi.restoreAllMocks());

  // Work Tracker 2088: "it appears behind toasts. It should appear on top of toasts."
  it('stands over a toast, one up before it or after, as a menu and as a phone’s Create sheet', async () => {
    const anchor = document.createElement('button');
    document.body.append(anchor);
    let toast: ToastApi | null = null;
    const Toaster = () => {
      toast = useToast();
      return null;
    };
    const page = (create: boolean) => (
      <ToastProvider>
        <Toaster />
        <PortalMenu anchor={anchor} onClose={() => {}} label="Actions" create={create}>
          <MenuActionRow label="Open" icon={null} onClick={() => {}} />
        </PortalMenu>
      </ToastProvider>
    );
    const { rerender } = render(page(false));
    act(() => toast!.show('Moved Q3 Roadmap.'));
    const stack = (await screen.findByText('Moved Q3 Roadmap.')).closest('.fixed')!;
    expect(stack.className).toContain('z-[var(--z-toast)]');
    expect(screen.getByRole('menu').className).toContain('z-(--z-menu)');
    rerender(page(true));
    expect(screen.getByRole('menu').className).toContain('z-(--z-menu)');
    anchor.remove();
  });

  it('closes as a dialog opens, which it would otherwise cover', () => {
    const onClose = vi.fn();
    const anchor = document.createElement('button');
    document.body.append(anchor);
    const page = (open: boolean) => (
      <>
        <PortalMenu anchor={anchor} onClose={onClose} label="Actions">
          <MenuActionRow label="Open" icon={null} onClick={() => {}} />
        </PortalMenu>
        <Dialog open={open} onClose={() => {}} ariaLabel="Search">
          <input aria-label="Find" />
        </Dialog>
      </>
    );
    const { rerender } = render(page(false));
    expect(onClose).not.toHaveBeenCalled();
    rerender(page(true));
    act(() => screen.getByRole('textbox', { name: 'Find' }).focus());
    expect(onClose).toHaveBeenCalled();
    anchor.remove();
  });

  it('scrolls a menu taller than the window', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(5000);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(224);
    const anchor = document.createElement('button');
    document.body.append(anchor);
    render(
      <PortalMenu anchor={anchor} onClose={() => {}} label="Actions">
        <MenuActionRow label="Open" icon={null} onClick={() => {}} />
      </PortalMenu>,
    );
    const menu = screen.getByRole('menu', { name: 'Actions' });
    expect(menu.style.maxHeight).toBe(`${window.innerHeight - 16}px`);
    expect(menu.style.overflowY).toBe('auto');
    expect(menu.style.top).toBe('8px');
    anchor.remove();
  });

  it('hands focus back to its trigger as an item closes it, so the dialog it opens returns there', () => {
    function Card() {
      const [anchor, setAnchor] = useState<HTMLElement | null>(null);
      const [asking, setAsking] = useState(false);
      const [editing, setEditing] = useState(false);
      return (
        <>
          <button type="button" onClick={(e) => setAnchor(e.currentTarget)}>
            Team options
          </button>
          {anchor ? (
            <PortalMenu anchor={anchor} onClose={() => setAnchor(null)} label="Team options">
              <MenuActionRow
                label="Edit Team"
                icon={null}
                onClick={() => {
                  setAnchor(null);
                  setEditing(true);
                }}
              />
              <MenuActionRow
                label="Delete Team"
                icon={null}
                onClick={() => {
                  setAnchor(null);
                  setAsking(true);
                }}
              />
            </PortalMenu>
          ) : null}
          <ConfirmDialog
            open={asking}
            title="Delete Team?"
            message="It goes."
            confirmLabel="Delete Team"
            onConfirm={() => setAsking(false)}
            onCancel={() => setAsking(false)}
          />
          {editing ? (
            <Dialog open onClose={() => setEditing(false)} ariaLabel="Edit Team">
              <input aria-label="Team name" autoFocus />
              <button type="button" onClick={() => setEditing(false)}>
                Close
              </button>
            </Dialog>
          ) : null}
        </>
      );
    }
    render(<Card />);
    const trigger = screen.getByRole('button', { name: 'Team options' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(document.activeElement?.textContent).toContain('Edit Team');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Team' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Team?' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.activeElement).toBe(trigger);

    // A dialog whose field takes focus as it opens (autoFocus) still returns it to the trigger.
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit Team' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Team name' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(document.activeElement).toBe(trigger);
  });

  it('places a menu that fits without a scroll', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    const anchor = document.createElement('button');
    document.body.append(anchor);
    render(
      <PortalMenu anchor={anchor} onClose={() => {}} label="Actions">
        <MenuActionRow label="Open" icon={null} onClick={() => {}} />
      </PortalMenu>,
    );
    const menu = screen.getByRole('menu', { name: 'Actions' });
    expect(menu.style.top).toBe('4px');
    expect(menu.style.maxHeight).toBe('');
    anchor.remove();
  });
});

// Work Tracker 2244: "I can't seem to close the drawer when I drag the bar at the top."
describe('PortalMenu as a phone’s Create sheet', () => {
  const PHONE = '(max-width: 639px)';
  let phone = true;
  const turned = new Set<() => void>();
  beforeEach(() => {
    phone = true;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return phone && query === PHONE;
      },
      addEventListener: (_: string, run: () => void) => turned.add(run),
      removeEventListener: (_: string, run: () => void) => turned.delete(run),
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    turned.clear();
  });

  const under = vi.fn();
  function Page() {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    return (
      <>
        <button type="button" onClick={(e) => setAnchor(e.currentTarget)}>
          Create
        </button>
        <button type="button" onClick={under}>
          Under
        </button>
        {anchor ? (
          <PortalMenu anchor={anchor} onClose={() => setAnchor(null)} label="Create" create>
            <MenuActionRow label="New Plan" icon={null} onClick={() => {}} />
            <MenuActionRow label="New Folder" icon={null} onClick={() => {}} />
          </PortalMenu>
        ) : null}
      </>
    );
  }
  const openSheet = async () => {
    render(<Page />);
    const trigger = screen.getByRole('button', { name: 'Create' });
    fireEvent.click(trigger);
    const menu = await screen.findByRole('menu', { name: 'Create' });
    // The drag's chunk, in.
    await act(async () => {
      await loadMenuSheetDrag();
    });
    return { trigger, menu, handle: menu.querySelector<HTMLElement>('[data-sheet-handle]')! };
  };
  const scrim = () => document.querySelector<HTMLElement>('[data-menu-scrim]')!;
  const gone = () => waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  const dragBy = (el: Element, dy: number) => {
    fireEvent.pointerDown(el, { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(el, { clientY: 300 + dy, pointerId: 1 });
    fireEvent.pointerUp(el, { clientY: 300 + dy, pointerId: 1 });
  };

  it('is dragged shut by its bar, covering the page until it is gone, and hands focus back', async () => {
    const { trigger, menu, handle } = await openSheet();
    dragBy(handle, 200);
    expect(menu.style.transform).toBe('translateY(calc(100% + 24px))');
    // The press that ends the drag reaches the dimmed page at most.
    fireEvent.click(scrim());
    expect(screen.getByRole('menu')).toBe(menu);
    await gone();
    expect(document.activeElement).toBe(trigger);
    expect(under).not.toHaveBeenCalled();
  });

  it('is dragged by its heading too, a short drag springing back', async () => {
    const { menu } = await openSheet();
    const heading = screen.getAllByText('Create').find((el) => menu.contains(el))!;
    fireEvent.pointerDown(heading, { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(heading, { clientY: 310, pointerId: 1 });
    expect(menu.style.transform).toBe('translateY(10px)');
    fireEvent.pointerUp(heading, { clientY: 310, pointerId: 1 });
    expect(screen.getByRole('menu')).toBe(menu);
  });

  it('is pulled shut from the top of its rows, which alone scroll', async () => {
    const { trigger, menu } = await openSheet();
    const rows = menu.querySelector<HTMLElement>('[data-menu-sheet-rows]')!;
    expect(rows.className).toContain('overflow-y-auto');
    expect(menu.className).not.toContain('overflow-y-auto');
    const row = screen.getByRole('menuitem', { name: 'New Plan' });
    expect(rows.contains(row)).toBe(true);
    const point = (clientY: number) => ({
      changedTouches: [{ identifier: 0, clientX: 50, clientY, target: row }],
    });
    fireEvent.touchStart(row, point(300));
    fireEvent.touchMove(row, point(310));
    fireEvent.touchMove(row, point(500));
    fireEvent.touchEnd(row, point(500));
    await gone();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes by Escape, by a tap on the page behind and by a Close only a screen reader meets', async () => {
    const { trigger } = await openSheet();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await gone();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    await screen.findByRole('menu');
    fireEvent.pointerDown(scrim());
    fireEvent.click(scrim());
    await gone();

    fireEvent.click(trigger);
    const menu = await screen.findByRole('menu');
    const close = screen.getByRole('button', { name: 'Close' });
    expect(menu.contains(close)).toBe(false);
    // The arrow keys keep to the rows.
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement?.textContent).toContain('New Folder');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('New Plan');
    fireEvent.click(close);
    await gone();
    expect(document.activeElement).toBe(trigger);
  });

  it('becomes an anchored menu with nothing left of the drag when the phone is turned wide', async () => {
    const { handle } = await openSheet();
    fireEvent.pointerDown(handle, { clientY: 300, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientY: 340, pointerId: 1 });
    act(() => {
      phone = false;
      turned.forEach((run) => run());
    });
    const menu = screen.getByRole('menu', { name: 'Create' });
    expect(menu.hasAttribute('data-menu-sheet')).toBe(false);
    expect(menu.style.transform).toBe('');
    expect(menu.style.animation).toBe('');
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(document.activeElement?.textContent).toContain('New Plan');
  });
});
