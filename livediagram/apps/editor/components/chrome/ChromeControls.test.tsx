// @vitest-environment jsdom

// The bottom bar's right-hand cluster (docs/specs/007-editor/editor-tour.md "Where it appears"): Learn leads it,
// immediately left of Tools (which holds Search, liveworkspace/docs/specs/004-index/footer-tools-menu.md), then
// Settings; with no tour on offer, Tools leads.

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  publishTourOffer,
  resetTourOffersForTests,
} from '@liveworkspace/workbench/components/tour/tour-offer';
import { resetTourOfferButtonForTests } from '@liveworkspace/workbench/components/tour/TourOfferButton';
import { emptyBarSlots } from '@liveworkspace/workbench/components/chrome/bar-gaps';
import { ChromeControls } from './ChromeControls';

afterEach(() => {
  cleanup();
  act(() => resetTourOffersForTests());
  resetTourOfferButtonForTests();
});

const controls = () =>
  [...screen.getByTestId('bar').querySelectorAll('button, a')].map((el) =>
    el.getAttribute('aria-label'),
  );

function Bar() {
  return (
    <div data-testid="bar">
      <ChromeControls
        onOpenSearch={() => {}}
        onOpenSettings={() => {}}
        labelled
        appearance={false}
      />
    </div>
  );
}

describe('ChromeControls order', () => {
  it('puts Learn first, immediately left of Tools, then Settings', () => {
    render(<Bar />);
    act(() => publishTourOffer('draw', { id: 'draw', name: 'Draw', rank: 1, start: () => {} }));
    const order = controls();
    expect(order[0]).toBe('Learn');
    expect(order[1]).toBe('Tools');
    expect(order.indexOf('Settings')).toBeGreaterThan(1);
    expect(order).not.toContain('Search');
  });

  it('leads with Tools while no tour is on offer', () => {
    render(<Bar />);
    expect(controls()[0]).toBe('Tools');
    expect(controls().some((c) => c?.startsWith('Learn'))).toBe(false);
  });
});

describe('ChromeControls on a phone', () => {
  // Work Tracker 1508 (editor-app.md "Tab bar"): a phone's bar gives the tabs the room of the bell and the light /
  // dark switch, so the pair is hidden there; with no bell on screen a leaving toast fades where it is.
  it('hides the bell and the appearance as one pair under the phone variant', () => {
    render(<Bar />);
    const bell = screen.getByRole('button', { name: /^Notifications/ });
    expect(bell.closest('[class~="phone:hidden"]')).not.toBeNull();
  });
});

describe('ChromeControls leaves no empty slot (Work Tracker 1990)', () => {
  it('takes no slot in the bar for a control hidden or empty, on a phone or wider', () => {
    render(
      <div data-testid="gap-bar">
        <ChromeControls onOpenSearch={() => {}} onOpenSettings={() => {}} labelled />
      </div>,
    );
    act(() => publishTourOffer('draw', { id: 'draw', name: 'Draw', rank: 1, start: () => {} }));
    const bar = screen.getByTestId('gap-bar');
    // The cluster's own children, as each bar lays them out (its wrapper is `contents` on a phone).
    expect(emptyBarSlots(bar, 'phone').map((el) => el.outerHTML)).toEqual([]);
    expect(emptyBarSlots(bar, 'wide').map((el) => el.outerHTML)).toEqual([]);
  });
});
