// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useTabPreview } from './useTabPreview';

type El = { id: string; x: number; fill?: string; label?: { text: string } };
type T = { id: string; elements: El[] };

function harness() {
  let tabs: T[] = [
    {
      id: 't',
      elements: [
        { id: 'a', x: 0, label: { text: 'A' } },
        { id: 'b', x: 5 },
      ],
    },
    { id: 'other', elements: [{ id: 'z', x: 0 }] },
  ];
  const tabsRef = { current: tabs };
  const previewingRef = { current: false };
  const { result } = renderHook(() =>
    useTabPreview<El, T>({
      tabsRef,
      tickTabs: (map) => {
        tabs = map(tabs);
      },
      previewingRef,
    }),
  );
  return {
    preview: result.current,
    previewingRef,
    elements: () => tabs[0]!.elements,
    // A colleague's change, in React state and (a render later) in the mirror; `lag` leaves the mirror behind.
    peer: (map: (els: El[]) => El[], lag = false) => {
      tabs = tabs.map((t) => (t.id === 't' ? { ...t, elements: map(t.elements) } : t));
      if (!lag) tabsRef.current = tabs;
    },
  };
}
const red = (els: El[]) => els.map((el) => ({ ...el, fill: 'red' }));
const blue = (els: El[]) => els.map((el) => ({ ...el, fill: 'blue' }));

describe('useTabPreview', () => {
  it('puts the very same elements back, and clears the flag', () => {
    const h = harness();
    const before = h.elements();
    h.preview.show('t', red);
    expect(h.previewingRef.current).toBe(true);
    expect(h.elements()[0]).toMatchObject({ fill: 'red' });
    h.preview.show('t', blue);
    expect(h.preview.originals('t')).toBe(before);
    h.preview.end();
    expect(h.elements()).toBe(before);
    expect(h.previewingRef.current).toBe(false);
  });

  it.each([false, true])('keeps what a colleague did meanwhile (mirror behind: %s)', (lag) => {
    const h = harness();
    h.preview.show('t', red);
    // Their whole element arrives as they have it, without the preview, moved; `b` goes; `c` is new.
    h.peer(
      () => [
        { id: 'a', x: 40, label: { text: 'A' } },
        { id: 'c', x: 9 },
      ],
      lag,
    );
    h.preview.show('t', blue);
    h.preview.end();
    expect(h.elements()).toEqual([
      { id: 'a', x: 40, label: { text: 'A' } },
      { id: 'c', x: 9 },
    ]);
  });

  it('keeps a colleague value for the very field being previewed', () => {
    const h = harness();
    h.preview.show('t', red);
    h.peer((els) => els.map((el) => (el.id === 'a' ? { ...el, fill: 'green' } : el)));
    h.preview.end();
    expect(h.elements()[0]).toMatchObject({ fill: 'green' });
    expect(h.elements()[1]).toEqual({ id: 'b', x: 5 });
  });

  it('takes the preview off its own tab when another tab is previewed', () => {
    const h = harness();
    const before = h.elements();
    h.preview.show('t', red);
    h.preview.show('other', blue);
    expect(h.elements()).toBe(before);
    h.preview.end();
    h.preview.end();
    expect(h.previewingRef.current).toBe(false);
  });
});
