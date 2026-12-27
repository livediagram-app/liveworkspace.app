// @vitest-environment jsdom
// The palette dropdown's keyboard (docs/specs/004-interface-design/menus.md "Not menus"): its menu is portalled to the
// page's end, so the keys take focus into it and back.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaletteDropdown } from './PaletteDropdown';

const options = [
  { id: 'select', label: 'Select' },
  { id: 'pan', label: 'Pan' },
  { id: 'laser', label: 'Laser', disabled: true },
  { id: 'zen', label: 'Zen' },
];

const list = () => screen.queryByRole('listbox');
const option = (name: string) => screen.getByRole('option', { name });
const on = () => document.activeElement;

function show(props: Partial<Parameters<typeof PaletteDropdown>[0]> = {}) {
  const onChange = vi.fn();
  render(
    <PaletteDropdown
      ariaLabel="Selection mode"
      value="pan"
      options={options}
      onChange={onChange}
      {...props}
    />,
  );
  const trigger = screen.getByRole('button', { name: 'Selection mode' });
  // Enter on a focused button: the key, then the click it makes (no pointer, so no detail).
  const enter = () => {
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.click(trigger, { detail: 0 });
  };
  return { onChange, trigger, enter };
}

describe('the palette dropdown from the keyboard', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens on Enter with focus on the current option, and picks back to the trigger', () => {
    const { onChange, trigger, enter } = show();
    enter();
    expect(on()).toBe(option('Pan'));
    // Past the option that cannot be picked, and no further than the ends.
    fireEvent.keyDown(on()!, { key: 'ArrowDown' });
    expect(on()).toBe(option('Zen'));
    fireEvent.keyDown(on()!, { key: 'ArrowDown' });
    expect(on()).toBe(option('Zen'));
    fireEvent.keyDown(on()!, { key: 'Home' });
    expect(on()).toBe(option('Select'));
    fireEvent.keyDown(on()!, { key: 'Enter' });
    fireEvent.click(on()!, { detail: 0 });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('select');
    expect(list()).toBeNull();
    expect(on()).toBe(trigger);
  });

  it('opens on Down Arrow, and Escape closes it alone and gives focus back', () => {
    const { onChange, trigger } = show();
    const editor = vi.fn();
    window.addEventListener('keydown', editor);
    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    expect(on()).toBe(option('Pan'));
    fireEvent.keyDown(on()!, { key: 'Escape' });
    expect(list()).toBeNull();
    expect(on()).toBe(trigger);
    expect(onChange).not.toHaveBeenCalled();
    expect(editor).not.toHaveBeenCalled();
    window.removeEventListener('keydown', editor);
  });

  it('closes on Tab, going on from the trigger', () => {
    const { trigger, enter } = show();
    enter();
    // Not prevented: the browser moves on from the trigger, which has focus by then.
    expect(fireEvent.keyDown(on()!, { key: 'Tab' })).toBe(true);
    expect(on()).toBe(trigger);
    expect(list()).toBeNull();
  });

  it('moves by position in a tile grid', () => {
    const { enter } = show({ grid: true, value: 'select' });
    // Two across: Select, Pan over Laser, Zen.
    const at: Record<string, [number, number]> = { Select: [0, 0], Pan: [80, 0], Zen: [80, 50] };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const [x, y] = at[this.textContent] ?? [0, 0];
      return new DOMRect(x, y, 70, 40);
    });
    enter();
    expect(on()).toBe(option('Select'));
    fireEvent.keyDown(on()!, { key: 'ArrowRight' });
    expect(on()).toBe(option('Pan'));
    fireEvent.keyDown(on()!, { key: 'ArrowDown' });
    expect(on()).toBe(option('Zen'));
  });

  it('leaves focus where it was when a pointer opens it', () => {
    const { trigger } = show();
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger, { detail: 1 });
    expect(list()).toBeTruthy();
    expect(list()!.contains(on())).toBe(false);
  });
});
