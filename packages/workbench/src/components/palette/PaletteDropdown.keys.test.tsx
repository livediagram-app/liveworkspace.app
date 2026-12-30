// @vitest-environment jsdom
// The dropdown's keys and its foot (livesites's device selector is its heaviest use): Down on the trigger opens it on
// the chosen option, arrows, Home and End walk the options skipping disabled ones, Escape closes it back onto the
// trigger, and a footer turns the menu into a dialog whose listbox scrolls above it.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PaletteDropdown } from './PaletteDropdown';

const options = [
  { id: 'wide', label: 'Widescreen', group: 0, detail: '1920 × 1080' },
  { id: 'desk', label: 'Desktop', group: 0, detail: '1440 × 900' },
  { id: 'off', label: 'Gone', group: 1, disabled: true },
  { id: 'pad', label: 'iPad', group: 1, detail: '820 × 1180' },
];

function show(footer?: React.ReactNode) {
  const onChange = vi.fn();
  render(
    <PaletteDropdown
      ariaLabel="Device"
      value="desk"
      options={options}
      onChange={onChange}
      groupLabels={{ 0: 'Desktop', 1: 'Tablet' }}
      groupDetails={{ 0: '1024 and wider', 1: '640 to 1023' }}
      footer={footer}
      comfortable
    />,
  );
  return { onChange, trigger: screen.getByRole('button', { name: 'Device' }) };
}

describe('a dropdown by keyboard', () => {
  it('opens on the chosen option, walks past a disabled one, and closes back onto the trigger', async () => {
    const { onChange, trigger } = show();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    // The focus moves on the next frame, once the menu is drawn.
    await act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
    expect(document.activeElement?.getAttribute('data-option-id')).toBe('desk');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('data-option-id')).toBe('pad');
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement?.getAttribute('data-option-id')).toBe('wide');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement?.getAttribute('data-option-id')).toBe('pad');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("heads each band with its name and detail, and shows each option's detail", () => {
    const { trigger } = show();
    fireEvent.click(trigger);
    const list = screen.getByRole('listbox');
    expect(list.textContent).toContain('1024 and wider');
    expect(screen.getByRole('option', { name: /iPad/ }).textContent).toContain('820 × 1180');
  });

  it('puts a footer under a scrolling listbox, inside a dialog', () => {
    const { trigger } = show(<button type="button">Portrait</button>);
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Device' });
    expect(dialog.querySelector('[role="listbox"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Portrait' })).toBeTruthy();
  });
});
