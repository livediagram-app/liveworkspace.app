import { describe, expect, it, vi } from 'vitest';
import { intentOf, modKey, moveIndex, trapTab } from './keys';

const key = (
  k: string,
  mods: Partial<{
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    isComposing: boolean;
  }> = {},
) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
});

describe('intentOf', () => {
  it('reads the bar keys', () => {
    expect(intentOf(key('ArrowDown'))).toBe('down');
    expect(intentOf(key('ArrowUp'))).toBe('up');
    expect(intentOf(key('PageUp'))).toBe('first');
    expect(intentOf(key('PageDown'))).toBe('last');
    expect(intentOf(key('Escape'))).toBe('close');
  });

  it('makes Enter insert and Ctrl or Cmd Enter open', () => {
    expect(intentOf(key('Enter'))).toBe('insert');
    expect(intentOf(key('Enter', { ctrlKey: true }))).toBe('open');
    expect(intentOf(key('Enter', { metaKey: true }))).toBe('open');
    expect(intentOf(key('Enter', { shiftKey: true }))).toBeNull();
    expect(intentOf(key('Enter', { altKey: true }))).toBeNull();
  });

  it('ignores keys while an input method is composing, and every other key', () => {
    expect(intentOf(key('Enter', { isComposing: true }))).toBeNull();
    expect(intentOf(key('a'))).toBeNull();
    expect(intentOf(key('Tab'))).toBeNull();
  });
});

describe('moveIndex', () => {
  it('moves and wraps at either end', () => {
    expect(moveIndex(0, 'down', 3)).toBe(1);
    expect(moveIndex(2, 'down', 3)).toBe(0);
    expect(moveIndex(0, 'up', 3)).toBe(2);
    expect(moveIndex(2, 'up', 3)).toBe(1);
    expect(moveIndex(-1, 'down', 3)).toBe(0);
    expect(moveIndex(1, 'first', 3)).toBe(0);
    expect(moveIndex(1, 'last', 3)).toBe(2);
  });

  it('has nowhere to go in an empty list, and keeps a stale index in range', () => {
    expect(moveIndex(0, 'down', 0)).toBe(-1);
    expect(moveIndex(7, null, 3)).toBe(2);
  });
});

describe('trapTab', () => {
  const setup = () => {
    document.body.innerHTML =
      '<div id="c"><input id="a"><button id="m">M</button><button id="z">Z</button><button disabled>D</button></div><button id="out">Out</button>';
    const c = document.getElementById('c') as HTMLElement;
    return {
      c,
      a: document.getElementById('a') as HTMLElement,
      z: document.getElementById('z') as HTMLElement,
      out: document.getElementById('out') as HTMLElement,
    };
  };

  it('wraps from the last control to the first, and back with Shift', () => {
    const { c, a, z } = setup();
    const e = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() };
    z.focus();
    expect(trapTab(e, c, z)).toBe(true);
    expect(document.activeElement).toBe(a);
    expect(e.preventDefault).toHaveBeenCalled();
    const back = { key: 'Tab', shiftKey: true, preventDefault: vi.fn() };
    expect(trapTab(back, c, a)).toBe(true);
    expect(document.activeElement).toBe(z);
  });

  it('lets Tab move normally inside, and pulls stray focus back in', () => {
    const { c, a, out } = setup();
    expect(trapTab({ key: 'Tab', shiftKey: false, preventDefault: vi.fn() }, c, a)).toBe(false);
    expect(trapTab({ key: 'Tab', shiftKey: false, preventDefault: vi.fn() }, c, out)).toBe(true);
    expect(document.activeElement).toBe(a);
    expect(trapTab({ key: 'x', shiftKey: false, preventDefault: vi.fn() }, c, a)).toBe(false);
  });
});

describe('modKey', () => {
  it('names the key the way the keyboard does', () => {
    expect(modKey('MacIntel')).toBe('⌘');
    expect(modKey('Win32')).toBe('Ctrl');
    expect(modKey('Linux x86_64')).toBe('Ctrl');
  });
});
