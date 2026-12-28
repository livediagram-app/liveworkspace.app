// @vitest-environment jsdom
// Hide From Recording over several tabs (liveworkspace/docs/specs/006-media/walkthroughs.md "Hide From Recording"):
// what was hidden on one tab, its arrows included, stays hidden when something is picked on the next.

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useHidden } from './useHidden';
import { useWalkthroughHost, type WalkthroughHostInput } from './useWalkthroughHost';

afterEach(cleanup);

const input = (activeTab: string, drawn: readonly unknown[] = []): WalkthroughHostInput => ({
  itemId: 'd1',
  apiBase: '/api',
  apiFetch: vi.fn(),
  apiHeaders: () => Promise.resolve({}),
  viewport: {
    get: () => ({ zoom: 1, offset: { x: 0, y: 0 } }),
    subscribe: () => () => undefined,
    setView: () => undefined,
  },
  tabs: [
    {
      id: 'one',
      name: 'One',
      elements: [
        { id: 'box', type: 'shape' },
        {
          id: 'line',
          type: 'arrow',
          from: { kind: 'pinned', elementId: 'box' },
          to: { kind: 'free' },
        },
        ...drawn,
      ],
    },
    { id: 'two', name: 'Two', elements: [{ id: 'other', type: 'shape' }] },
    // Not loaded yet.
    { id: 'three', name: 'Three' },
  ],
  activeTab,
  selectTab: () => undefined,
  selection: () => [],
  author: null,
});

it('keeps an arrow hidden with its element after a pick on another tab', () => {
  const { result, rerender } = renderHook(
    ({ tab }) => {
      const host = useWalkthroughHost(input(tab));
      return useHidden(() => null, true, undefined, true, host.elements);
    },
    { initialProps: { tab: 'one' } },
  );
  act(() => result.current.toggle('box'));
  expect([...result.current.hidden]).toEqual(['box', 'line']);
  rerender({ tab: 'two' });
  act(() => result.current.toggle('other'));
  expect([...result.current.hidden].sort()).toEqual(['box', 'line', 'other']);
});

it('hides an arrow drawn onto an element that is already hidden', () => {
  const { result, rerender } = renderHook(
    ({ drawn }: { drawn: readonly unknown[] }) => {
      const host = useWalkthroughHost(input('one', drawn));
      return useHidden(() => null, true, undefined, true, host.elements);
    },
    { initialProps: { drawn: [] as readonly unknown[] } },
  );
  act(() => result.current.toggle('box'));
  rerender({
    drawn: [
      {
        id: 'late',
        type: 'arrow',
        from: { kind: 'free' },
        to: { kind: 'pinned', elementId: 'box' },
      },
    ],
  });
  expect([...result.current.hidden].sort()).toEqual(['box', 'late', 'line']);
});
