// @vitest-environment jsdom
// A dialog opened over an open menu closes it, as menus stand over dialogs (Work Tracker 2088); a dialog the menu draws
// itself stands over the menu instead.
import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog/Dialog';
import { Portal } from '../Portal';
import { MenuTreeContext } from './menu-tree';
import { useControlMenu } from './useControlMenu';
import { useMenu } from './useMenu';

function CommandMenu({ onClose }: { onClose: () => void }) {
  const { attach, surfaceProps } = useMenu({ onClose, label: 'Actions' });
  return (
    <div ref={attach} {...surfaceProps}>
      <button type="button" role="menuitem">
        Open
      </button>
    </div>
  );
}
// A control menu stays while the focus is elsewhere, where a command menu goes with it.
function ControlMenu({ onClose, children }: { onClose: () => void; children?: React.ReactNode }) {
  const { attach, surfaceProps, tree } = useControlMenu({ onClose, label: 'Element menu' });
  return (
    <Portal>
      <MenuTreeContext.Provider value={tree}>
        <div ref={attach} {...surfaceProps}>
          <button type="button">Bold</button>
          {children}
        </div>
      </MenuTreeContext.Provider>
    </Portal>
  );
}
const Box = ({ name, children }: { name: string; children?: React.ReactNode }) => (
  <Dialog open onClose={() => {}} ariaLabel={name}>
    <button type="button">{`In ${name}`}</button>
    {children}
  </Dialog>
);

describe('useCloseForDialog', () => {
  it.each([
    ['a command menu', CommandMenu],
    ['a control menu', ControlMenu],
  ])('closes %s as a dialog opens over it', (_, Menu) => {
    const onClose = vi.fn();
    const page = (searching: boolean) => (
      <>
        <Menu onClose={onClose} />
        {searching ? <Box name="Search" /> : null}
      </>
    );
    const { rerender } = render(page(false));
    expect(onClose).not.toHaveBeenCalled();
    rerender(page(true));
    act(() => screen.getByRole('button', { name: 'In Search' }).focus());
    expect(onClose).toHaveBeenCalled();
  });

  it('leaves a menu open in the dialog it is in', () => {
    const onClose = vi.fn();
    function Page() {
      const [on, setOn] = useState(false);
      return (
        <Box name="Share">
          <button type="button" onClick={() => setOn(true)}>
            More
          </button>
          {on ? <ControlMenu onClose={onClose} /> : null}
        </Box>
      );
    }
    render(<Page />);
    act(() => screen.getByRole('button', { name: 'More' }).click());
    act(() => screen.getByRole('button', { name: 'In Share' }).focus());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stands a dialog the menu draws itself over the menu, which stays', () => {
    const onClose = vi.fn();
    render(
      <ControlMenu onClose={onClose}>
        <Box name="Rename" />
      </ControlMenu>,
    );
    act(() => screen.getByRole('button', { name: 'In Rename' }).focus());
    expect(onClose).not.toHaveBeenCalled();
    const backdrop = document.querySelector('[data-dialog-backdrop]')!;
    expect(backdrop.className).toContain('z-[calc(var(--z-menu)+1)]');
  });
});
