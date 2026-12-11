// @vitest-environment jsdom
// Slide Deck's count on its Tools icon (docs/specs/012-collaboration/presentation-mode.md "Where it lives";
// liveworkspace/docs/specs/004-index/footer-tools-menu.md "Marks on an icon"; Work Tracker 1675): the deck's slides,
// none with none, and the row republished only when that number changes.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { toolCountLabel } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { useToolsDoorItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import type { CanvasChromeProps } from './CanvasChrome';

vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/lib/editor-deferred-code', () => ({
  loadToolPanels: () => new Promise(() => undefined),
}));

import { useCanvasToolPanels } from './useCanvasToolPanels';

afterEach(cleanup);

const wiring = () => ({ position: null, onReset: () => undefined, dock: undefined });
const deck = (slides: number) =>
  ({
    deck: { slides: Array.from({ length: slides }, (_, i) => ({ id: `s${i}` })) },
  }) as unknown as NonNullable<CanvasChromeProps['slideDeck']>;

function Host({
  slideDeck,
  other = 0,
}: {
  slideDeck?: CanvasChromeProps['slideDeck'];
  other?: number;
}) {
  useCanvasToolPanels({
    props: { slideDeck, activeTabId: `t${other}` } as unknown as CanvasChromeProps,
    chromeHidden: false,
    panelWiringFor: wiring as never,
  });
  return null;
}

const published: unknown[] = [];
function Count() {
  const row = useToolsDoorItems().find((r) => r.id === 'slide-deck');
  useEffect(() => {
    if (row) published.push(row);
  }, [row]);
  if (!row) return <p>No row</p>;
  return <p>Count: {row.count ? toolCountLabel(row.count) || 'none' : 'unset'}</p>;
}

describe('Slide Deck’s count', () => {
  it('counts the deck’s slides, none with none, and republishes only on a new count', () => {
    const { rerender } = render(
      <>
        <Host slideDeck={deck(0)} />
        <Count />
      </>,
    );
    expect(screen.getByText('Count: none')).toBeTruthy();
    act(() =>
      rerender(
        <>
          <Host slideDeck={deck(5)} />
          <Count />
        </>,
      ),
    );
    expect(screen.getByText('Count: 5 slides')).toBeTruthy();
    const before = published.length;
    // Another change to the deck's inputs (the tab) with the same count: the row stays as it was.
    act(() =>
      rerender(
        <>
          <Host slideDeck={deck(5)} other={1} />
          <Count />
        </>,
      ),
    );
    expect(published.length).toBe(before);
    act(() =>
      rerender(
        <>
          <Host slideDeck={deck(1)} />
          <Count />
        </>,
      ),
    );
    expect(screen.getByText('Count: 1 slide')).toBeTruthy();
  });

  it('has no row without a deck', () => {
    render(
      <>
        <Host />
        <Count />
      </>,
    );
    expect(screen.getByText('No row')).toBeTruthy();
  });
});
