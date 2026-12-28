// @vitest-environment jsdom
// The device selector (docs/specs/004-interface-design/device-preview.md) and the Design panel's one line that follows
// it (site-editor.md "Right panel").
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSiteEditorForTests, siteEditorState } from './site-editor-store';
import { frameSiteKey } from './site-frame';
import { DeviceSelector } from './DeviceSelector';
import { EditingLine, listWords } from './design/EditingLine';

const trigger = () => screen.getByRole('button', { name: /^Device: / });
const openMenu = () => fireEvent.click(trigger());
// The menu lists one breakpoint's devices (device-preview.md): a tile over them switches the breakpoint.
const showBreakpoint = (name: 'Desktop' | 'Tablet' | 'Phone') =>
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Breakpoint' })).getByRole('button', {
      name: new RegExp(`^${name}`),
    }),
  );

beforeEach(() => {
  resetSiteEditorForTests();
  localStorage.clear();
  frameSiteKey.current = 'site-1';
});

describe('the device selector', () => {
  it('shows the device by name alone, its size and breakpoint said only to a screen reader', () => {
    render(<DeviceSelector compact={false} />);
    expect(trigger().getAttribute('aria-label')).toBe('Device: Desktop, 1440 by 900');
    expect(trigger().textContent).toBe('Desktop');
    openMenu();
    // No widths or sizes in the rows or the band headings (Thomas, 2026-12-20: "iPhone SE, not iPhone SE 375").
    // (A default device's shortcut key, 1 to 3, closes its row.)
    for (const o of screen.getAllByRole('option'))
      expect(o.textContent.replace(/[123]$/, '')).not.toMatch(/×|\d{3}/);
    showBreakpoint('Phone');
    expect(screen.getByRole('option', { name: /^iPhone SE/ }).textContent).not.toMatch(/375/);
  });

  it('lists only the breakpoint’s own devices, the iPhone Duo folded a phone and open a tablet, and Custom last', () => {
    render(<DeviceSelector compact={false} />);
    openMenu();
    const desktop = screen.getAllByRole('option').map((o) => o.getAttribute('data-option-id'));
    expect(desktop).not.toContain('iphone-17');
    expect(desktop.at(-1)).toBe('custom');
    showBreakpoint('Phone');
    const ids = screen.getAllByRole('option').map((o) => o.getAttribute('data-option-id'));
    expect(ids).toContain('iphone-duo-folded');
    expect(ids).not.toContain('ipad-pro-11');
    expect(ids.at(-1)).toBe('custom');
    showBreakpoint('Tablet');
    // Open, the iPhone Duo is a tablet's width.
    expect(screen.getAllByRole('option').map((o) => o.getAttribute('data-option-id'))).toContain(
      'iphone-duo-open',
    );
  });

  it('switches the breakpoint with the device, and turns a phone into Tablet in landscape', () => {
    render(<DeviceSelector compact={false} />);
    openMenu();
    showBreakpoint('Phone');
    fireEvent.click(screen.getAllByRole('option', { name: /^iPhone 17\b/ })[0]!);
    expect(siteEditorState().breakpoint).toBe('phone');
    openMenu();
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Orientation' })).getByRole('radio', {
        name: 'Landscape',
      }),
    );
    expect(siteEditorState().frame.landscape).toBe(true);
    expect(siteEditorState().breakpoint).toBe('tablet');
  });

  it('gives a monitor one orientation, saying why', () => {
    render(<DeviceSelector compact={false} />);
    openMenu();
    const landscape = screen.getByRole('radio', { name: 'Landscape' });
    expect((landscape as HTMLButtonElement).disabled).toBe(true);
  });

  it('takes a custom size as typed once it is a size, and keeps it in bounds on leaving', () => {
    render(<DeviceSelector compact={false} />);
    openMenu();
    fireEvent.click(screen.getByRole('option', { name: /^Custom/ }));
    openMenu();
    const width = screen.getByRole('spinbutton', { name: 'Width in CSS Pixels' });
    fireEvent.change(width, { target: { value: '7' } });
    expect(siteEditorState().frame.custom.width).toBe(1100);
    fireEvent.change(width, { target: { value: '700' } });
    expect(siteEditorState().frame.custom.width).toBe(700);
    expect(siteEditorState().breakpoint).toBe('tablet');
    fireEvent.change(width, { target: { value: '9000' } });
    act(() => void fireEvent.blur(width));
    expect(siteEditorState().frame.custom.width).toBe(3840);
  });
});

describe('the Design panel line', () => {
  it('calls Desktop the base, and says what Tablet or Phone holds of its own, with a way back', () => {
    const reset = vi.fn();
    const { rerender } = render(<EditingLine bp="desktop" own={[]} onResetAll={reset} />);
    expect(screen.getByRole('status').textContent).toContain('The base for every size.');
    expect(screen.queryByRole('button', { name: 'Reset to Desktop' })).toBeNull();
    rerender(<EditingLine bp="phone" own={[]} onResetAll={reset} />);
    expect(screen.getByRole('status').textContent).toContain('Changes here override Desktop.');
    rerender(<EditingLine bp="tablet" own={['alignment', 'spacing']} onResetAll={reset} />);
    expect(screen.getByRole('status').textContent).toContain('Own alignment and spacing.');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to Desktop' }));
    expect(reset).toHaveBeenCalledOnce();
  });

  it('lists words as a sentence does', () => {
    expect(
      [[], ['size'], ['size', 'spacing'], ['alignment', 'size', 'spacing']].map(listWords),
    ).toEqual(['', 'size', 'size and spacing', 'alignment, size and spacing']);
  });
});
