// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DASHBOARD_SETTINGS_LINK,
  FORM_SETTINGS_LINK,
  SHEET_SETTINGS_LINK,
} from './tab-style-links';
import { takeOpenOn } from './settings-open-on';
import {
  setConfiguring,
  useConfiguring,
  useRegisterConfigurable,
} from '@/hooks/plan/configure-store';

// docs/specs/011-theme/canvas-and-theme-dialog.md "One dialog, this editor's profile": each tab kind's Fine-tune link
// opens the Configure of the setting that really styles it (docs/specs/026-plan/configure.md).
afterEach(() => {
  document.body.innerHTML = '';
  act(() => setConfiguring(false));
  takeOpenOn('sheet');
  takeOpenOn('form');
});

describe('the Tab Style links', () => {
  it.each([
    ['sheet', SHEET_SETTINGS_LINK, 'view'],
    ['form', FORM_SETTINGS_LINK, 'layout'],
    ['dashboard', DASHBOARD_SETTINGS_LINK, null],
  ] as const)(
    "opens the %s tab's Configure from its corner tool, on the part that styles it",
    (kind, link, section) => {
      const reg = renderHook(() => useRegisterConfigurable(kind, 'x', true));
      const open = renderHook(() => useConfiguring());
      act(() => link.onOpen());
      expect(open.result.current).toBe(true);
      if (kind !== 'dashboard') expect(takeOpenOn(kind)).toBe(section);
      reg.unmount();
    },
  );

  it("presses a Sheet's own cog on an ordinary tab, asking for Sheet Options", () => {
    document.body.innerHTML = `<div data-plan-sheet="s"><button aria-label="Sheet Settings"></button></div>`;
    let asked: string | null = null;
    const onSheet = vi.fn(() => (asked = takeOpenOn('sheet')));
    document.querySelector('button')!.addEventListener('click', onSheet);
    SHEET_SETTINGS_LINK.onOpen();
    expect(onSheet).toHaveBeenCalledOnce();
    expect(asked).toBe('view');
    // Taken once: a later press of the cog opens as it always does.
    expect(takeOpenOn('sheet')).toBeNull();
  });

  it('does nothing when neither its tool nor its cog is on screen, and drops its ask', () => {
    const open = renderHook(() => useConfiguring());
    expect(() => SHEET_SETTINGS_LINK.onOpen()).not.toThrow();
    expect(() => FORM_SETTINGS_LINK.onOpen()).not.toThrow();
    expect(() => DASHBOARD_SETTINGS_LINK.onOpen()).not.toThrow();
    expect(open.result.current).toBe(false);
    expect(takeOpenOn('sheet')).toBeNull();
    expect(takeOpenOn('form')).toBeNull();
  });
});
