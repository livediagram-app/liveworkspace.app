// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isInMenuSurface } from '@liveworkspace/ui';
import { ToolbarPopover } from './ToolbarPopover';

// docs/specs/007-editor/article-pages.md "The page toolbar", "Its menus" (livedocuments and liveknowledge).
const onClose = vi.fn();
const onLeave = vi.fn();
const picked = vi.fn();

// A menu 500 px tall under a button `top` px down a window 800 px high.
let top = 0;
beforeEach(() => {
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('innerWidth', 1000);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 40, right: 76, top, bottom: top + 36, width: 36, height: 36 }) as DOMRect,
  );
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(498);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const f of [onClose, onLeave, picked]) f.mockReset();
});

const show = () => {
  const bar = (
    <>
      <div contentEditable suppressContentEditableWarning data-testid="writing" tabIndex={0} />
      <div data-page-toolbar="">
        <button data-anchor="insert">Insert</button>
        <button>After</button>
      </div>
    </>
  );
  const r = render(
    <>
      {bar}
      {null}
    </>,
  );
  const open = () =>
    r.rerender(
      <>
        {bar}
        <ToolbarPopover anchor="insert" menu label="Insert" onClose={onClose} onLeave={onLeave}>
          <div role="menu" aria-label="Insert">
            <button role="menuitem" onClick={picked}>
              Image
            </button>
            <button role="menuitem">Quote</button>
          </div>
        </ToolbarPopover>
      </>,
    );
  return { open };
};
const frame = () => screen.getByRole('menu').parentElement!;

describe('a page toolbar popover', () => {
  it('opens under its button with the room for it', () => {
    top = 60;
    show().open();
    expect(frame().style.top).toBe('102px');
    expect(frame().style.bottom).toBe('');
  });

  it('opens above its button low on the screen, and scrolls past the room it has', () => {
    top = 600;
    show().open();
    expect(frame().style.bottom).toBe('206px');
    expect(frame().style.top).toBe('');
    cleanup();
    // Neither side holds it: the larger one, its height kept to it.
    top = 300;
    show().open();
    expect(frame().style.top).toBe('342px');
    expect(parseFloat(frame().style.maxHeight)).toBeLessThan(458);
    expect(frame().className).toContain('overflow-y-auto');
  });

  it('keeps above a phone’s keyboard', () => {
    top = 60;
    vi.stubGlobal('visualViewport', {
      offsetTop: 0,
      height: 400,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    show().open();
    expect(parseFloat(frame().style.maxHeight)).toBeLessThan(298);
  });

  it('takes a menu’s keys when opened from the toolbar, and never the caret from the writing', () => {
    const { open } = show();
    screen.getByText('Insert').focus();
    open();
    expect(document.activeElement?.textContent).toBe('Image');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Quote');
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(onLeave).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe('After');
    cleanup();
    const second = show();
    screen.getByTestId('writing').focus();
    second.open();
    expect(document.activeElement).toBe(screen.getByTestId('writing'));
  });

  // Down on the AI panel's Sign In went to the next page.
  it('keeps the canvas’s keys away while the focus is in one that holds controls', () => {
    render(
      <ToolbarPopover anchor="ai" label="AI" onClose={onClose} onLeave={onLeave}>
        <a href="/sign-in">Sign In</a>
      </ToolbarPopover>,
    );
    expect(isInMenuSurface(screen.getByRole('link', { name: 'Sign In' }))).toBe(true);
  });
});
