import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuSheetDrag as Dragger } from './MenuSheetDrag';

// liveworkspace/docs/specs/004-index/one-explorer.md "The New menu's rows": the sheet's drag is a chunk of its own,
// and the sheet works by tap while it is on its way or if it never comes.
vi.mock('./menu-sheet-drag-loader', () => ({ loadMenuSheetDrag: vi.fn() }));
// The shared test setup has the menu in already, with the real loader: taken afresh, so the mock is what it asks.
let PortalMenu: typeof import('./Menu').PortalMenu;
let MenuActionRow: typeof import('./Menu').MenuActionRow;
let MenuSheetDrag: typeof Dragger;
let load: ReturnType<typeof vi.mocked<typeof import('./menu-sheet-drag-loader').loadMenuSheetDrag>>;
beforeAll(async () => {
  vi.resetModules();
  ({ PortalMenu, MenuActionRow } = await import('./Menu'));
  ({ MenuSheetDrag } = await import('./MenuSheetDrag'));
  load = vi.mocked((await import('./menu-sheet-drag-loader')).loadMenuSheetDrag);
});

const chosen = vi.fn();

function Page() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" onClick={(e) => setAnchor(e.currentTarget)}>
        Create
      </button>
      {anchor ? (
        <PortalMenu anchor={anchor} onClose={() => setAnchor(null)} label="Create" create>
          <MenuActionRow label="New Plan" icon={null} onClick={chosen} />
        </PortalMenu>
      ) : null}
    </>
  );
}

const open = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  await act(async () => {});
  return screen.getByRole('menu', { name: 'Create' });
};
const dragDown = (menu: HTMLElement) => {
  const handle = menu.querySelector('[data-sheet-handle]')!;
  fireEvent.pointerDown(handle, { clientY: 300, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientY: 600, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientY: 600, pointerId: 1 });
};

describe('the New menu sheet without its drag code', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 639px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    load.mockReset();
    chosen.mockReset();
  });

  it.each([
    ['is still on its way', () => new Promise<null>(() => {})],
    ['failed', () => Promise.resolve(null)],
  ])('is whole and works by tap while the chunk %s', async (_, answer) => {
    load.mockImplementation(answer);
    render(<Page />);
    const menu = await open();
    expect(menu.querySelector('[data-sheet-handle]')).not.toBeNull();
    dragDown(menu);
    expect(menu.style.transform).toBe('');
    expect(screen.getByRole('menu')).toBe(menu);
    fireEvent.click(document.querySelector('[data-menu-scrim]')!);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await act(async () => {});
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Plan' }));
    expect(chosen).toHaveBeenCalledOnce();
  });

  it('drags once the chunk arrives, with nothing redrawn', async () => {
    let arrive!: (c: typeof Dragger) => void;
    load.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    render(<Page />);
    const menu = await open();
    const row = screen.getByRole('menuitem', { name: 'New Plan' });
    await act(async () => arrive(MenuSheetDrag));
    expect(screen.getByRole('menu')).toBe(menu);
    expect(screen.getByRole('menuitem', { name: 'New Plan' })).toBe(row);
    dragDown(menu);
    expect(menu.style.transform).toBe('translateY(calc(100% + 24px))');
  });
});
