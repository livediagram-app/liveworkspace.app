// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useToolbarDropdownKeys } from './toolbar-dropdown-keys';

afterEach(cleanup);

const onPick = vi.fn();
const onOutsideKey = vi.fn();

function Dropdown({ role = 'listbox' }: { role?: 'listbox' | 'dialog' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const keys = useToolbarDropdownKeys({ open, setOpen, rootRef, menuRef });
  const choice = role === 'listbox' ? 'option' : undefined;
  return (
    <div onKeyDown={onOutsideKey}>
      <div contentEditable suppressContentEditableWarning tabIndex={0} data-testid="text">
        Words
      </div>
      <div ref={rootRef}>
        <button
          onKeyDown={keys.trigger.onKeyDown}
          onClick={(e) => {
            keys.trigger.pressed(e);
            setOpen((o) => !o);
          }}
        >
          Block type
        </button>
        {open ? (
          <div ref={menuRef} role={role} onKeyDown={keys.menu.onKeyDown} onClick={keys.menu.picked}>
            {['Paragraph', 'Heading 1', 'Bullet', 'Numbered'].map((name, i) => (
              <button
                key={name}
                role={choice}
                aria-selected={choice ? i === 1 : undefined}
                aria-pressed={choice ? undefined : i === 1}
                disabled={i === 2 && role === 'listbox'}
                onClick={() => void onPick(name)}
                ref={(el) => {
                  // Two columns, for the grid.
                  if (el)
                    el.getBoundingClientRect = () =>
                      new DOMRect((i % 2) * 30, Math.floor(i / 2) * 30, 28, 28);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const trigger = () => screen.getByRole('button', { name: 'Block type' });
const focused = () => document.activeElement?.textContent;
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

function openByKeys(role?: 'listbox' | 'dialog') {
  onPick.mockReset();
  onOutsideKey.mockReset();
  render(<Dropdown role={role} />);
  trigger().focus();
  press('ArrowDown');
}

describe('a rich-text toolbar dropdown by keyboard', () => {
  it('opens on Down Arrow with focus on the current choice', () => {
    openByKeys();
    expect(focused()).toBe('Heading 1');
  });

  it('opens on Enter or Space, which press the trigger with no pointer', () => {
    render(<Dropdown />);
    trigger().focus();
    press('Enter');
    fireEvent.click(trigger(), { detail: 0 });
    expect(focused()).toBe('Heading 1');
  });

  it('walks the rows with the arrows, Home and End, past a disabled one and no further than the ends', () => {
    openByKeys();
    const walked = ['ArrowDown', 'ArrowDown', 'Home', 'ArrowUp', 'End', 'ArrowLeft'].map((key) => {
      press(key);
      return focused();
    });
    expect(walked).toEqual([
      'Numbered',
      'Numbered',
      'Paragraph',
      'Paragraph',
      'Numbered',
      'Numbered',
    ]);
  });

  it('walks a grid of toggles by where they are', () => {
    openByKeys('dialog');
    const walked = ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight'].map((key) => {
      press(key);
      return focused();
    });
    expect(walked).toEqual(['Numbered', 'Bullet', 'Paragraph', 'Heading 1']);
  });

  it('picks the focused row and gives focus back to the trigger', () => {
    openByKeys();
    fireEvent.click(document.activeElement!, { detail: 0 });
    expect(onPick).toHaveBeenCalledWith('Heading 1');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes alone on Escape, back to the trigger, with nothing else hearing the key', () => {
    openByKeys();
    onOutsideKey.mockReset();
    press('Escape');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(onOutsideKey).not.toHaveBeenCalled();
  });

  it('closes on Tab from the trigger, so Tab goes on from there', () => {
    openByKeys();
    press('Tab');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('opened by a pointer, leaves focus in the text, where Escape closes the menu and not the edit', () => {
    onOutsideKey.mockReset();
    render(<Dropdown />);
    const text = screen.getByTestId('text');
    text.focus();
    fireEvent.pointerDown(trigger());
    fireEvent.click(trigger(), { detail: 1 });
    expect(screen.getByRole('listbox')).toBeTruthy();
    expect(document.activeElement).toBe(text);
    press('Escape');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(text);
    expect(onOutsideKey).not.toHaveBeenCalled();
    // With the menu closed the key is the text's own again.
    press('Escape');
    expect(onOutsideKey).toHaveBeenCalledTimes(1);
  });
});
