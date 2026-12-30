// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import { useShortcutsEnabled } from './useShortcutsEnabled';

const KEY = 'app:v2:shortcuts-enabled';

afterEach(() => window.localStorage.clear());

// The per-device shortcuts switch (docs/specs/007-editor/editor-app.md).
describe('useShortcutsEnabled', () => {
  it('reads the stored switch', () => {
    window.localStorage.setItem(KEY, 'false');
    const { result } = renderHook(() => useShortcutsEnabled(KEY));
    expect(result.current.enabled).toBe(false);
  });

  it('persists a flip, and reports it', () => {
    const track = vi.fn();
    configureWorkbench(testBindings({ track }));
    const { result } = renderHook(() => useShortcutsEnabled(KEY));
    act(() => result.current.setEnabled(false));
    expect(result.current.enabled).toBe(false);
    expect(window.localStorage.getItem(KEY)).toBe('false');
    act(() => result.current.setEnabled(true));
    expect(result.current.enabled).toBe(true);
    expect(track.mock.calls).toEqual([
      ['UI', 'Toggled', 'ShortcutsOff'],
      ['UI', 'Toggled', 'ShortcutsOn'],
    ]);
  });

  it('keeps every reader in step, so a Settings flip reaches the editor', () => {
    const editor = renderHook(() => useShortcutsEnabled(KEY));
    const settings = renderHook(() => useShortcutsEnabled(KEY));
    act(() => settings.result.current.setEnabled(false));
    expect(editor.result.current.enabled).toBe(false);
  });
});
