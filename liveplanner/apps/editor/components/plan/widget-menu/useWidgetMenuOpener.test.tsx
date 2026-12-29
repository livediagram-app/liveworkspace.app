// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMenuKey, isTypingTarget, underneath, useWidgetMenuOpener } from './useWidgetMenuOpener';

// docs/specs/026-plan/board-widgets.md "The widget menu": what opens it, and what it leaves alone.
afterEach(cleanup);

function Widget({ enabled = true, open }: { enabled?: boolean; open: () => void }) {
  const opener = useWidgetMenuOpener<string>(enabled, open);
  return (
    <div
      role="group"
      aria-label="w"
      tabIndex={0}
      onContextMenu={(e) => opener.onContextMenu('w', e)}
      onKeyDown={(e) => opener.onKeyDown('w', e)}
    >
      <input aria-label="words" />
      <span>value</span>
    </div>
  );
}

describe('useWidgetMenuOpener', () => {
  it('opens a pointerless right-click (the Menu key) under the widget, from the keyboard', () => {
    const open = vi.fn();
    render(<Widget open={open} />);
    const el = screen.getByRole('group');
    fireEvent.contextMenu(el, { clientX: 0, clientY: 0 });
    expect(open).toHaveBeenCalledWith('w', underneath(el), el, 'keyboard');
    fireEvent.contextMenu(el, { clientX: 5, clientY: 6 });
    expect(open).toHaveBeenLastCalledWith('w', { x: 5, y: 6 }, el, 'pointer');
  });

  it('stands aside for a right-click something inside took, for typing, and when off', () => {
    const open = vi.fn();
    const view = render(<Widget open={open} />);
    const value = screen.getByText('value');
    const taken = createEvent.contextMenu(value);
    taken.preventDefault();
    fireEvent(value, taken);
    fireEvent.contextMenu(screen.getByRole('textbox'));
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'F10', shiftKey: true });
    view.rerender(<Widget enabled={false} open={open} />);
    fireEvent.contextMenu(value, { clientX: 5, clientY: 6 });
    fireEvent.keyDown(screen.getByRole('group'), { key: 'ContextMenu' });
    expect(open).not.toHaveBeenCalled();
  });

  it('opens on the Menu key and Shift+F10, but Enter only where the host asks', () => {
    const open = vi.fn();
    render(<Widget open={open} />);
    const el = screen.getByRole('group');
    fireEvent.keyDown(el, { key: 'Enter' });
    expect(open).not.toHaveBeenCalled();
    fireEvent.keyDown(el, { key: 'ContextMenu' });
    fireEvent.keyDown(el, { key: 'F10', shiftKey: true });
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe('isTypingTarget and isMenuKey', () => {
  it('knows text being typed and the menu keys', () => {
    const edit = document.createElement('div');
    edit.setAttribute('contenteditable', 'true');
    const off = document.createElement('div');
    off.setAttribute('contenteditable', 'false');
    expect(isTypingTarget(edit)).toBe(true);
    expect(isTypingTarget(off)).toBe(false);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(null)).toBe(false);
    expect(isMenuKey({ key: 'F10', shiftKey: false })).toBe(false);
    expect(isMenuKey({ key: 'ContextMenu', shiftKey: false })).toBe(true);
  });
});
