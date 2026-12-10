// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createRevealStore, PEER_REVEAL_MS } from '../../lib/changeset-reveals';
import { setDrawnCursors } from '../../lib/drawn-cursors';
import {
  ChangesetRevealContext,
  ChangesetRevealOverlay,
  edgePoint,
} from './ChangesetRevealOverlay';

// The agent's outline (docs/specs/024-agents/blueprints/agent-changesets.md) and a person's reveal
// (liveworkspace/docs/specs/011-workbench/peer-activity.md), drawn by the one overlay.
type El = { id: string; x: number; y: number; width: number; height: number };
const box = (id: string, x: number): El => ({ id, x, y: 10, width: 100, height: 50 });
const boundsOf = (el: El) => ({ x: el.x, y: el.y, width: el.width, height: el.height });

describe('ChangesetRevealOverlay', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function setUp(elements: El[] = [box('a', 0), box('b', 200)]) {
    const store = createRevealStore();
    const view = render(
      <ChangesetRevealContext.Provider value={store}>
        <ChangesetRevealOverlay elements={elements} tabId="t1" boundsOf={boundsOf} />
      </ChangesetRevealContext.Provider>,
    );
    return { store, view };
  }

  it("outlines each element an agent touched 4 px outside, in the author's colour, for the reveal time", () => {
    const { store, view } = setUp();
    act(() =>
      store.add({
        changesetId: 'cs_1',
        tabId: 't1',
        color: 'rgb(255, 0, 0)',
        ids: ['a', 'gone'],
        until: Date.now() + 2000,
      }),
    );
    const outlines = view.container.querySelectorAll<HTMLElement>('[data-reveal-id]');
    expect([...outlines].map((o) => o.dataset.revealId)).toEqual(['a']);
    expect(outlines[0]!.style).toMatchObject({
      left: '-4px',
      top: '6px',
      width: '108px',
      height: '58px',
    });
    expect(outlines[0]!.style.border).toBe('2px solid rgb(255, 0, 0)');
    expect(outlines[0]!.className).toContain('changeset-reveal');
    expect(
      view.container.querySelector('[data-changeset-reveal]')!.getAttribute('aria-hidden'),
    ).toBe('true');
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(view.container.querySelector('[data-reveal-id]')).toBeNull();
  });

  it("rings a peer's change once, tags and fades in what they added, and ghosts what they removed", () => {
    const { store, view } = setUp([box('a', 0), box('new', 200)]);
    act(() => {
      store.addPeer({
        presenceId: 'p1',
        tabId: 't1',
        color: 'rgb(14, 165, 233)',
        name: 'Ada',
        items: [
          { id: 'a', kind: 'changed' },
          { id: 'new', kind: 'added' },
          { id: 'old', kind: 'removed', box: { x: 400, y: 0, width: 20, height: 20 } },
        ],
      });
      vi.advanceTimersByTime(16);
    });
    const mark = (id: string) =>
      view.container.querySelector<HTMLElement>(`[data-reveal-id="${id}"]`)!;
    expect(mark('a').className).toContain('peer-reveal-ring');
    expect(mark('a').style.border).toBe('1.5px solid rgb(14, 165, 233)');
    expect(mark('a').textContent).toBe('');
    expect(mark('new').textContent).toBe('Ada');
    expect(mark('old').className).toContain('peer-reveal-ghost');
    expect(mark('old').style.border).toBe('1.5px dashed rgb(14, 165, 233)');
    expect(mark('old').style.left).toBe('396px');
    // Opacity only: the added element's own node fades in, never scaled.
    const css = view.container.querySelector('style')!.textContent;
    expect(css).toContain('[data-element-id="new"]');
    expect(css).toContain('peer-reveal-in');
    expect(css).not.toContain('scale');
    act(() => {
      vi.advanceTimersByTime(PEER_REVEAL_MS);
    });
    expect(view.container.querySelector('[data-reveal-id]')).toBeNull();
  });

  it("names what a person added only while their cursor is not drawn here, and an agent's always", () => {
    const { store, view } = setUp([box('a', 0), box('b', 200)]);
    const cursors = {};
    act(() => setDrawnCursors(cursors, ['p1']));
    act(() => {
      store.addPeer({
        presenceId: 'p1',
        tabId: 't1',
        color: 'rgb(14, 165, 233)',
        name: 'Ada',
        items: [{ id: 'a', kind: 'added' }],
      });
      store.addPeer({
        presenceId: 'agent:k1',
        tabId: 't1',
        color: 'rgb(249, 115, 22)',
        name: "Webber's Agent",
        items: [{ id: 'b', kind: 'added' }],
      });
      vi.advanceTimersByTime(16);
    });
    const mark = (id: string) =>
      view.container.querySelector<HTMLElement>(`[data-reveal-id="${id}"]`)!;
    // Ada's cursor pill names her already (peer-activity.md "One name per person"); the agent has no cursor.
    expect(mark('a').textContent).toBe('');
    expect(mark('b').textContent).toBe("Webber's Agent");
    act(() => setDrawnCursors(cursors, []));
    expect(mark('a').textContent).toBe('Ada');
  });

  it('draws nothing for another tab, or without a feed', () => {
    const { store, view } = setUp();
    act(() =>
      store.add({
        changesetId: 'cs_1',
        tabId: 't2',
        color: '#f00',
        ids: ['a'],
        until: Date.now() + 2000,
      }),
    );
    expect(view.container.querySelector('[data-reveal-id]')).toBeNull();
    cleanup();
    const bare = render(
      <ChangesetRevealOverlay elements={[box('a', 0)]} tabId="t1" boundsOf={boundsOf} />,
    );
    expect(bare.container.innerHTML).toBe('');
  });
});

describe('edgePoint', () => {
  const rect = { left: 0, top: 0, right: 1000, bottom: 600 };
  it('puts the chip on the side facing the change, inset from the edge', () => {
    expect(edgePoint(rect, { x: 3000, y: 300 }, 20)).toEqual({ x: 980, y: 300 });
    expect(edgePoint(rect, { x: 500, y: -900 }, 20)).toEqual({ x: 500, y: 20 });
    const corner = edgePoint(rect, { x: -5000, y: 5000 }, 20);
    expect(corner.y).toBe(580);
    expect(corner.x).toBeGreaterThanOrEqual(20);
  });
});
