// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_SITES } from '@liveworkspace/sites';
import { FOURTEEN_APPS } from '@liveworkspace/sites/fourteen-apps-testing';
import { HubArt, lineLength, ringAngle, ringPoint } from './HubArt';
import { HUB_TURN_MS } from './HubStage';

// The front door's orbit (liveworkspace/docs/specs/010-site/site.md "The front door"), one category at a time.

let onScreen: (isIntersecting: boolean) => void = () => {};
let reduced = false;

beforeEach(() => {
  reduced = false;
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private readonly tell: (entries: { isIntersecting: boolean }[]) => void;
      constructor(tell: (entries: { isIntersecting: boolean }[]) => void) {
        this.tell = tell;
      }
      observe() {
        const was = onScreen;
        onScreen = (isIntersecting) => {
          was(isIntersecting);
          this.tell([{ isIntersecting }]);
        };
        this.tell([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduced && query.includes('reduced-motion'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => {
  cleanup();
  onScreen = () => {};
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const shown = () => document.querySelector<HTMLElement>('[data-hub-stage]')!.dataset['hubStage'];
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const art = () => screen.getByRole('navigation', { name: 'The apps' });

describe('the orbit in the page’s HTML', () => {
  it('links every app, the unseen ones out of reach', () => {
    const html = renderToStaticMarkup(<HubArt />);
    const dom = new DOMParser().parseFromString(html, 'text/html');
    for (const app of APP_SITES) {
      const link = dom.querySelector(`a[href="${app.url}"]`);
      expect(link?.getAttribute('aria-label')).toBe(`${app.name}: ${app.makes}`);
      expect(link?.closest('[inert]') !== null, app.name).toBe(app.category !== 'work');
    }
    expect(dom.querySelectorAll('[data-on]')).toHaveLength(1);
  });

  it('draws fourteen, five to a ring, each on a line of its own', () => {
    render(<HubArt sites={FOURTEEN_APPS} />);
    const sets = [...document.querySelectorAll('[data-hub-set]')];
    expect(sets.map((set) => set.querySelectorAll('a').length)).toEqual([5, 5, 4]);
    expect(sets.map((set) => set.querySelectorAll('[data-hub-line]').length)).toEqual([5, 5, 4]);
  });
});

describe('where the apps stand', () => {
  const ring = (n: number) => Array.from({ length: n }, (_, i) => ringPoint(i, n));

  it('puts one upper right, and two on a diagonal', () => {
    const [one] = ring(1);
    expect(one!.x).toBeGreaterThan(300);
    expect(one!.y).toBeLessThan(300);
    const [low, high] = ring(2);
    expect([low!.x < 300, low!.y > 300, high!.x > 300, high!.y < 300]).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it('puts three upper left, upper right and at the bottom, and four in the corners', () => {
    expect(ring(3)).toEqual([
      { x: 92.2, y: 180 },
      { x: 507.8, y: 180 },
      { x: 300, y: 540 },
    ]);
    expect(new Set(ring(4).map(({ x }) => x)).size).toBe(2);
    expect(new Set(ring(4).map(({ y }) => y)).size).toBe(2);
  });

  it.each([3, 4, 5, 6])('keeps %i level from side to side and clear of each other', (n) => {
    const points = ring(n);
    for (const { x, y } of points)
      expect(points.some((p) => Math.abs(p.x - (600 - x)) < 0.2 && Math.abs(p.y - y) < 0.2)).toBe(
        true,
      );
    for (const [i, a] of points.entries())
      for (const b of points.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(200);
  });
});

describe('the lines', () => {
  it('reach their tiles, or stop under the name of one near the top', () => {
    const lengths = (n: number) => Array.from({ length: n }, (_, i) => lineLength(ringAngle(i, n)));
    expect(lengths(3)).toEqual([240, 240, 240]);
    expect(lengths(2)).toEqual([240, 121]);
    expect(lengths(4)).toEqual([121, 121, 240, 240]);
    expect(lengths(5)).toEqual([136, 136, 240, 240, 240]);
  });
});

describe('the orbit moving on', () => {
  it('goes round every 4.5 seconds', () => {
    render(<HubArt />);
    expect(HUB_TURN_MS).toBe(4500);
    expect(shown()).toBe('work');
    wait(4499);
    expect(shown()).toBe('work');
    wait(1);
    expect(shown()).toBe('knowledge');
    wait(4500);
    expect(shown()).toBe('people');
    wait(4500);
    expect(shown()).toBe('work');
  });

  it('stops for good once a tab is picked, with no pause button left', () => {
    render(<HubArt />);
    fireEvent.click(screen.getByRole('tab', { name: 'People' }));
    expect(shown()).toBe('people');
    expect(screen.queryByRole('button', { name: /Animation/ })).toBeNull();
    wait(HUB_TURN_MS * 4);
    expect(shown()).toBe('people');
  });

  it('pauses and plays from its button, which holds the lines and the cursor too', () => {
    render(<HubArt />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause the Apps’ Animation' }));
    expect(document.querySelector('[data-hub-still]')).toBeTruthy();
    wait(HUB_TURN_MS * 2);
    expect(shown()).toBe('work');
    fireEvent.click(screen.getByRole('button', { name: 'Play the Apps’ Animation' }));
    expect(document.querySelector('[data-hub-still]')).toBeNull();
    wait(HUB_TURN_MS);
    expect(shown()).toBe('knowledge');
  });

  it('waits under the pointer', () => {
    render(<HubArt />);
    fireEvent.pointerEnter(art());
    wait(HUB_TURN_MS * 2);
    expect(shown()).toBe('work');
    fireEvent.pointerLeave(art());
    wait(HUB_TURN_MS);
    expect(shown()).toBe('knowledge');
  });

  it('waits while focus is inside', () => {
    render(<HubArt />);
    const link = screen.getByRole('link', { name: /livediagram/ });
    vi.spyOn(link, 'matches').mockReturnValue(true);
    fireEvent.focus(link);
    wait(HUB_TURN_MS * 2);
    expect(shown()).toBe('work');
    fireEvent.blur(link);
    wait(HUB_TURN_MS);
    expect(shown()).toBe('knowledge');
  });

  it('waits off the screen and in a hidden tab', () => {
    render(<HubArt />);
    act(() => onScreen(false));
    wait(HUB_TURN_MS * 2);
    expect(shown()).toBe('work');
    act(() => onScreen(true));
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    wait(HUB_TURN_MS * 2);
    expect(shown()).toBe('work');
    hidden.mockRestore();
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    wait(HUB_TURN_MS);
    expect(shown()).toBe('knowledge');
  });

  it('never moves with reduced motion, and the tabs still work', () => {
    reduced = true;
    render(<HubArt />);
    expect(screen.queryByRole('button', { name: /Animation/ })).toBeNull();
    wait(HUB_TURN_MS * 3);
    expect(shown()).toBe('work');
    fireEvent.click(screen.getByRole('tab', { name: 'Knowledge' }));
    expect(shown()).toBe('knowledge');
  });
});

describe('the orbit’s tabs', () => {
  it('are one Tab stop, and the arrows, Home and End choose along them', () => {
    render(<HubArt />);
    const tab = (name: string) => screen.getByRole('tab', { name });
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    tab('Work').focus();
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    press('ArrowRight');
    expect(document.activeElement).toBe(tab('Knowledge'));
    expect(shown()).toBe('knowledge');
    press('End');
    expect(shown()).toBe('people');
    press('ArrowRight');
    expect(shown()).toBe('work');
    press('ArrowLeft');
    expect(shown()).toBe('people');
    press('Home');
    expect(shown()).toBe('work');
    const panel = document.getElementById(tab('Work').getAttribute('aria-controls')!)!;
    expect(panel.getAttribute('aria-labelledby')).toBe(tab('Work').id);
    expect(panel.inert || panel.hasAttribute('inert')).toBe(false);
  });
});
