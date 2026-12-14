// @vitest-environment jsdom
// Add as a connected tab's memory (connected-tabs.md "Linked from a Send to", "Remembered"): both switches on the first
// time, then as last left for each kind of destination; a storage that fails or holds junk forgets, never fails.
import { describe, expect, it, vi } from 'vitest';
import {
  LINK_TABS_FIRST,
  LINK_TABS_MEMORY_KEY,
  recallLinkTabs,
  rememberLinkTabs,
} from './link-tabs-memory';

const memoryStore = (seed: Record<string, string> = {}) => {
  const held = new Map(Object.entries(seed));
  return {
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => void held.set(k, v),
    held,
  };
};

describe('link tabs memory', () => {
  it('starts both on, then keeps each destination apart', () => {
    const store = memoryStore();
    expect(recallLinkTabs('slides', store)).toEqual(LINK_TABS_FIRST);
    rememberLinkTabs('slides', { on: true, both: false }, store);
    rememberLinkTabs('plan', { on: false, both: true }, store);
    expect(recallLinkTabs('slides', store)).toEqual({ on: true, both: false });
    expect(recallLinkTabs('plan', store)).toEqual({ on: false, both: true });
    expect(recallLinkTabs('infographic', store)).toEqual(LINK_TABS_FIRST);
  });

  it('forgets junk, a wrong shape and a storage that throws', () => {
    expect(recallLinkTabs('plan', memoryStore({ [LINK_TABS_MEMORY_KEY]: '{oops' }))).toEqual(
      LINK_TABS_FIRST,
    );
    expect(recallLinkTabs('plan', memoryStore({ [LINK_TABS_MEMORY_KEY]: '[1]' }))).toEqual(
      LINK_TABS_FIRST,
    );
    expect(
      recallLinkTabs(
        'plan',
        memoryStore({ [LINK_TABS_MEMORY_KEY]: JSON.stringify({ plan: { on: 'yes', both: 1 } }) }),
      ),
    ).toEqual(LINK_TABS_FIRST);
    expect(
      recallLinkTabs(
        'plan',
        memoryStore({ [LINK_TABS_MEMORY_KEY]: JSON.stringify({ plan: null }) }),
      ),
    ).toEqual(LINK_TABS_FIRST);
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(recallLinkTabs('plan', broken)).toEqual(LINK_TABS_FIRST);
    expect(() => rememberLinkTabs('plan', { on: false, both: false }, broken)).not.toThrow();
    expect(recallLinkTabs('plan', null)).toEqual(LINK_TABS_FIRST);
    expect(() => rememberLinkTabs('plan', { on: false, both: false }, null)).not.toThrow();
  });

  it('uses the browser storage by default, and forgets where the browser refuses it', () => {
    rememberLinkTabs('knowledge', { on: false, both: false });
    expect(recallLinkTabs('knowledge')).toEqual({ on: false, both: false });
    localStorage.clear();
    const held = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('denied');
      },
    });
    try {
      expect(recallLinkTabs('knowledge')).toEqual(LINK_TABS_FIRST);
    } finally {
      Object.defineProperty(window, 'localStorage', held);
    }
  });

  it('forgets where there is no browser storage at all (the server)', () => {
    vi.stubGlobal('localStorage', undefined);
    try {
      expect(recallLinkTabs('plan')).toEqual(LINK_TABS_FIRST);
      expect(() => rememberLinkTabs('plan', { on: false, both: false })).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
