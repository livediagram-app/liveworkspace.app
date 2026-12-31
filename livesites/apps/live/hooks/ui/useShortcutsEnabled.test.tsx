// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useShortcutsEnabled } from './useShortcutsEnabled';

// The switch's own tests are in packages/workbench; this is the key this editor keeps it under.
it('keeps the switch under this editor’s key', () => {
  const { result } = renderHook(() => useShortcutsEnabled());
  act(() => result.current.setEnabled(false));
  expect(window.localStorage.getItem('livesites:v2:shortcuts-enabled')).toBe('false');
});
