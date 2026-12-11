// @vitest-environment jsdom
// docs/specs/026-plan/session-tabs.md "It starts at the top": on a desktop the page runs up to the canvas's top, the
// sidebar's head starting below the menu's cards and the card's header row ending before the corner card; under a
// banner, with the menu's cards past the sidebar, or on a phone it starts below the top row as before.
import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveplanner/project';
import type { CanvasLayout } from '@/lib/canvas-layer-insets';

const state = vi.hoisted(() => ({
  phone: false,
  layout: null as CanvasLayout | null,
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => state.phone,
  useIsLandscapePhone: () => false,
}));
vi.mock('@/hooks/ui/useCanvasLayerInsets', () => ({ useCanvasLayerInsets: () => state.layout }));
vi.mock('@/components/plan/CanvasCover', () => ({
  CanvasCover: ({ children, layout }: { children: ReactNode; layout: CanvasLayout }) => (
    <div data-session-page="" data-top={layout.insets.top}>
      {children}
    </div>
  ),
}));
vi.mock('@/components/plan/dashboard/DashboardMenuName', () => ({ DashboardMenuName: () => null }));

import { SessionFrame } from './SessionFrame';

const ROW = 77;
const layoutWith = (extra: Partial<CanvasLayout> = {}): CanvasLayout => ({
  insets: { top: ROW, right: 0, bottom: 0, left: 0 },
  band: null,
  ...extra,
});

// The menu's cards, ending `right` px across the screen.
function menuEndingAt(right: number) {
  const menu = document.createElement('div');
  menu.setAttribute('data-toolbar-menu', '');
  menu.getBoundingClientRect = () => ({ left: 12, top: 12, right, bottom: 65 }) as DOMRect;
  document.body.append(menu);
}

beforeEach(() => {
  const canvas = document.createElement('div');
  canvas.setAttribute('data-canvas-a11y-root', '');
  document.body.append(canvas);
  state.phone = false;
  state.layout = layoutWith();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    // The sidebar runs to 332 px across.
    return (
      this.tagName === 'ASIDE' ? { left: 12, top: 0, right: 332, bottom: 900 } : {}
    ) as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const draw = () =>
  render(
    <SessionFrame
      tab={{ id: 't', name: 'Refinement' } as Tab}
      sessionKind="refinement"
      kindLabel="Refinement"
      header={<div>Head</div>}
      sidebar={() => <div>Queue</div>}
      detail={<div>Card</div>}
    />,
  );
const page = () => document.querySelector<HTMLElement>('[data-session-page]')!;
const card = () => document.querySelector<HTMLElement>('section[aria-label="Card"]')!;
const aside = () => document.querySelector<HTMLElement>('aside')!;

describe('SessionFrame at the top', () => {
  it('starts at the canvas’s top, the corner card at the end of the card’s header row', () => {
    menuEndingAt(315);
    draw();
    expect(page().dataset['top']).toBe('0');
    expect(aside().style.paddingTop).toBe(`${ROW - 12}px`);
    expect(card().style.getPropertyValue('--item-head-end')).toBe(
      'calc(var(--corner-card-span, 0px) + 12px)',
    );
  });

  it('starts below the top row under a banner', () => {
    menuEndingAt(315);
    state.layout = layoutWith({ banner: true });
    draw();
    expect(page().dataset['top']).toBe(String(ROW));
    expect(card().style.getPropertyValue('--item-head-end')).toBe('');
  });

  it('starts below the top row when the menu’s cards reach past the sidebar', () => {
    menuEndingAt(400);
    draw();
    expect(page().dataset['top']).toBe(String(ROW));
    expect(aside().style.paddingTop).toBe('');
  });

  it('starts below the top row on a phone', () => {
    state.phone = true;
    menuEndingAt(315);
    draw();
    expect(page().dataset['top']).toBe(String(ROW));
  });
});
