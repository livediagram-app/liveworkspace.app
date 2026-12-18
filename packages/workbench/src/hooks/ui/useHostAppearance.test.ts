// @vitest-environment jsdom

// The page's appearance, live (useHostAppearance.ts): a flip of the `dark` class, an explicit pick or a System
// appearance the OS turns at sunset, re-renders the reader, both ways and repeatedly (Work Tracker 1942).
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hostAppearanceNow, useHostAppearance } from './useHostAppearance';

const html = document.documentElement;
afterEach(() => html.classList.remove('dark', 'other'));

const flush = () => act(async () => {});

describe('useHostAppearance', () => {
  it('reads the painted appearance', () => {
    expect(hostAppearanceNow()).toBe('light');
    html.classList.add('dark');
    expect(hostAppearanceNow()).toBe('dark');
  });

  it('follows the dark class both ways, repeatedly', async () => {
    const { result } = renderHook(() => useHostAppearance());
    expect(result.current).toBe('light');
    for (let i = 0; i < 2; i++) {
      html.classList.add('dark');
      await flush();
      expect(result.current).toBe('dark');
      html.classList.remove('dark');
      await flush();
      expect(result.current).toBe('light');
    }
  });

  it('re-renders for nothing when another class changes', async () => {
    let renders = 0;
    renderHook(() => {
      renders++;
      return useHostAppearance();
    });
    const before = renders;
    html.classList.add('other');
    await flush();
    expect(renders).toBe(before);
  });
});
