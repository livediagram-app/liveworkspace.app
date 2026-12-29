// @vitest-environment jsdom
// Page Transitions (docs/specs/030-site/theme-studio.md "Page Transitions"): a tile picks the transition, the speed
// opens once one is chosen, and each tile is named for what it does.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PAGE_TRANSITIONS, defaultSiteTheme, type SiteTheme } from '@livesites/design/site';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { PageTransitionSection } from './PageTransitionSection';

afterEach(cleanup);

function setup(theme: SiteTheme) {
  let now = theme;
  const setTheme = (fn: (t: SiteTheme) => SiteTheme) => {
    now = fn(now);
  };
  const view = render(<PageTransitionSection theme={now} setTheme={setTheme} />);
  return {
    get: () => now,
    rerender: () => view.rerender(<PageTransitionSection theme={now} setTheme={setTheme} />),
  };
}

describe('PageTransitionSection', () => {
  it('draws a tile for every transition, its name inside it, the one in use checked', () => {
    setup({ ...defaultSiteTheme(), transition: 'rise' });
    const tiles = screen.getAllByRole('radio');
    expect(tiles).toHaveLength(PAGE_TRANSITIONS.length);
    expect(screen.getByRole('radio', { name: /^Rise: / }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('radio', { name: /^Fade Through: / }).textContent).toBe('Fade Through');
  });

  it('picks a transition, and None takes it off', () => {
    const s = setup({ ...defaultSiteTheme(), transition: undefined });
    fireEvent.click(screen.getByRole('radio', { name: /^Zoom: / }));
    expect(s.get().transition).toBe('zoom');
    s.rerender();
    fireEvent.click(screen.getByRole('radio', { name: /^None: / }));
    expect(s.get().transition).toBeUndefined();
  });

  it('opens the speed only once a transition is chosen, and sets it', () => {
    const s = setup({ ...defaultSiteTheme(), transition: undefined });
    const speed = () =>
      screen.getByRole('radiogroup', { name: 'Page Transition' }).nextElementSibling!;
    expect(speed().getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: /^Fade: / }));
    s.rerender();
    expect(speed().getAttribute('aria-hidden')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /^Slow/ }));
    expect(s.get()).toMatchObject({ transition: 'fade', transitionSpeed: 'slow' });
  });
});
