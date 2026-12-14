// @vitest-environment jsdom

import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRevealStore, type Reveal } from '../../lib/changeset-reveals';
import { PeerMarkSpan, peerMarksOf, usePeerMark, usePeerMarks } from './usePeerMarks';

const reveal = (over: Partial<Reveal>): Reveal => ({
  id: 'r',
  source: 'peer',
  tabId: 't1',
  color: '#f00',
  name: 'Ada',
  ids: [],
  items: [],
  until: 10_000,
  ...over,
});

describe('peerMarksOf', () => {
  it('reads peer marks under a prefix on a tab, newest per id', () => {
    const reveals = [
      reveal({
        items: [
          { id: 'card:a', kind: 'changed', at: 1, until: 1501 },
          { id: 'cell:s:1', kind: 'changed', at: 1, until: 1501 },
        ],
      }),
      reveal({
        id: 'r2',
        color: '#0f0',
        name: 'Bo',
        items: [{ id: 'card:a', kind: 'added', at: 5, until: 1505 }],
      }),
      reveal({
        id: 'r3',
        tabId: 't2',
        items: [{ id: 'card:b', kind: 'changed', at: 1, until: 9 }],
      }),
      reveal({
        id: 'r4',
        source: 'agent',
        items: [{ id: 'card:c', kind: 'changed', at: 1, until: 9 }],
      }),
    ];
    expect(peerMarksOf(reveals, 't1', 'card:')).toEqual([
      { id: 'a', color: '#0f0', name: 'Bo', kind: 'added', at: 5 },
    ]);
    expect(peerMarksOf(reveals, null, 'card:').map((m) => m.id)).toEqual(['a', 'b']);
  });
});

describe('usePeerMarks', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders its mark while the reveal lasts and only when its own marks change', () => {
    const store = createRevealStore();
    let renders = 0;
    function Card({ id }: { id: string }) {
      renders++;
      const mark = usePeerMark(store, 't1', 'card:', id);
      return (
        <div data-testid={id}>
          <PeerMarkSpan mark={mark} variant="ring" />
        </div>
      );
    }
    const view = render(<Card id="a" />);
    const before = renders;
    act(() => {
      store.addPeer({
        presenceId: 'p',
        tabId: 't1',
        color: '#f00',
        name: 'Ada',
        items: [{ id: 'card:other', kind: 'changed' }],
      });
      vi.advanceTimersByTime(16);
    });
    expect(renders).toBe(before);
    act(() => {
      store.addPeer({
        presenceId: 'p',
        tabId: 't1',
        color: '#f00',
        name: 'Ada',
        items: [{ id: 'card:a', kind: 'changed' }],
      });
      vi.advanceTimersByTime(16);
    });
    const span = view.getByTestId('a').querySelector('[data-peer-mark="ring"]');
    expect(span).not.toBeNull();
    expect((span as HTMLElement).style.getPropertyValue('--peer-colour')).toBe('#f00');
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(view.getByTestId('a').querySelector('[data-peer-mark]')).toBeNull();
  });

  it('reads nothing without a store', () => {
    function Probe() {
      return <span data-testid="n">{usePeerMarks(null, null, 'x').length}</span>;
    }
    expect(render(<Probe />).getByTestId('n').textContent).toBe('0');
  });
});
