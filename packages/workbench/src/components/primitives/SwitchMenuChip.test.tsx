// @vitest-environment jsdom

// The switch chip and its menu (livediagram/docs/specs/007-editor/editor-modes.md "The mode switch", Work Tracker 1980):
// one control for the editor's mode and the Icons category's side. The mode switch's own use (its preview, its names)
// is covered in livediagram's ModeMenuChip.test.tsx and StartModeSwitch.menu.test.tsx.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@liveworkspace/vitest-config/axe';
import type { IconProps } from '@liveworkspace/ui';
import type { SwitchOption } from './SwitchMenu';
import { SwitchMenuChip } from './SwitchMenuChip';

afterEach(cleanup);

const Mark = (props: IconProps) => <svg data-mark="" {...props} />;
type Id = 'one' | 'two' | 'three';
const OPTIONS: readonly SwitchOption<Id>[] = [
  { id: 'one', label: 'One', description: 'The first', Icon: Mark, tint: 'bg-sky-100' },
  { id: 'two', label: 'Two', description: 'The second', Icon: Mark, tint: 'bg-pink-100' },
  { id: 'three', label: 'Three', description: 'The third', Icon: Mark, tint: 'bg-amber-100' },
];

function chip(over: Partial<Parameters<typeof SwitchMenuChip<Id>>[0]> = {}) {
  const onChange = vi.fn();
  render(
    <main>
      <SwitchMenuChip
        value="one"
        options={OPTIONS}
        onChange={onChange}
        name="Pick: One"
        menuLabel="Picker"
        {...over}
      />
    </main>,
  );
  return { onChange, button: screen.getByRole('button', { name: 'Pick: One' }) };
}

const row = (name: string) => screen.getByRole('menuitemradio', { name: new RegExp(`^${name}`) });
const menu = () => document.querySelector<HTMLElement>('[data-switch-menu]');

describe('SwitchMenuChip', () => {
  it('shows the current option, opens a named menu of every option with the current one checked', async () => {
    const { button } = chip({ value: 'two', name: 'Pick: One' });
    expect(button.textContent).toBe('Two');
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'Picker' })).toBeTruthy();
    expect(screen.getAllByRole('menuitemradio').map((r) => r.dataset.switchRow)).toEqual([
      'one',
      'two',
      'three',
    ]);
    expect(row('Two').getAttribute('aria-checked')).toBe('true');
    expect(row('One').getAttribute('aria-checked')).toBe('false');
    expect(await axeViolations()).toEqual([]);
  });

  it('picks another option and closes; the current one only closes', () => {
    const { onChange, button } = chip();
    fireEvent.click(button);
    fireEvent.click(row('One'));
    expect(onChange).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
    fireEvent.click(button);
    fireEvent.click(row('Three'));
    expect(onChange).toHaveBeenCalledWith('three');
    expect(menu()).toBeNull();
  });

  it('is a menu button on the keyboard: Down Arrow opens on the checked row, the arrows move, Escape closes', async () => {
    const { onChange, button } = chip();
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    const surface = await screen.findByRole('menu');
    expect(document.activeElement).toBe(row('One'));
    fireEvent.keyDown(surface, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(row('Two'));
    fireEvent.keyDown(surface, { key: 'Escape' });
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes on a press outside it, not on one in its portalled menu', () => {
    const { button } = chip({ placement: 'span' });
    fireEvent.click(button);
    fireEvent.pointerDown(row('Two'));
    fireEvent.mouseDown(row('Two'));
    expect(menu()).not.toBeNull();
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    expect(menu()).toBeNull();
  });

  it('shows each description under its name when there is no preview', () => {
    chip();
    fireEvent.click(screen.getByRole('button', { name: 'Pick: One' }));
    const described = document.getElementById(row('Two').getAttribute('aria-describedby')!)!;
    expect(described.textContent).toBe('The second');
    expect(described.className).not.toMatch(/sr-only/);
  });

  it('hands a preview the row pointed at or focused, its descriptions then for under 640px only', () => {
    chip({ renderPreview: (id) => <div data-preview={id} /> });
    fireEvent.click(screen.getByRole('button', { name: 'Pick: One' }));
    const preview = () => document.querySelector<HTMLElement>('[data-preview]')!;
    expect(preview().dataset.preview).toBe('one');
    fireEvent.pointerEnter(row('Three'));
    expect(preview().dataset.preview).toBe('three');
    fireEvent.focus(row('Two'));
    expect(preview().dataset.preview).toBe('two');
    const described = document.getElementById(row('Two').getAttribute('aria-describedby')!)!;
    expect(described.className).toMatch(/sm:sr-only/);
  });

  it('the field: full width, bordered on its own paper; its menu in place under it by default', () => {
    const { button } = chip();
    expect(button.className).toContain('w-full');
    expect(button.className).toContain('rounded-xl');
    expect(button.className).toContain('border-brand-200');
    fireEvent.click(button);
    expect(menu()!.className).toContain('absolute');
    expect(button.parentElement!.contains(menu())).toBe(true);
  });

  it('compact: the toolbar chip, its menu floating at its own width in a landmark; iconOnly drops the name', () => {
    const { button } = chip({ compact: true, iconOnly: true });
    expect(button.className).toContain('h-9');
    expect(button.textContent).toBe('');
    expect(button.querySelector('[data-mark]')).not.toBeNull();
    fireEvent.click(button);
    expect(menu()!.className).toContain('fixed');
    expect(menu()!.className).toContain('w-max');
    expect(screen.getByRole('region', { name: 'Picker' }).contains(menu())).toBe(true);
  });

  it('span: its menu portalled at the chip’s width, under it, following it as a panel scrolls', () => {
    const { button } = chip({ placement: 'span' });
    let top = 100;
    vi.spyOn(button, 'getBoundingClientRect').mockImplementation(
      () => ({ left: 20, top, bottom: top + 40, width: 300, right: 320, height: 40 }) as DOMRect,
    );
    fireEvent.click(button);
    expect(menu()!.style.width).toBe('300px');
    expect(menu()!.style.top).toBe('146px');
    expect(menu()!.className).not.toContain('w-max');
    top = 60;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(menu()!.style.top).toBe('106px');
  });

  it('a chip whose name is dropped is named by a tooltip too', () => {
    chip({ compact: true, iconOnly: true, named: true });
    const button = screen.getByRole('button', { name: 'Pick: One' });
    fireEvent.pointerEnter(button);
    fireEvent.focus(button);
    expect(button.getAttribute('aria-label')).toBe('Pick: One');
  });
});
