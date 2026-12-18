// @vitest-environment jsdom
// The session tools' popovers in Zen (docs/specs/012-collaboration/session-tools.md "The Session strip";
// liveworkspace/docs/specs/004-index/footer-tools-menu.md "Zen"): Zen keeps Timer, Vote and Poll pinned, so pressing
// one opens its view inside Tools there too, as it does outside Zen. The open tool is Tools' (`useToolView`); here a
// stub says which is open and draws the portal's body in place.
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CanvasChromeProps } from './CanvasChrome';

// Every lazy part is a stub naming what it would draw; the session popover (a lazy panel, lib/editor-deferred-code)
// shows which segment it opens.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Lazy(props: { segment?: string }) {
      return props.segment ? <p>Popover {props.segment}</p> : null;
    },
}));
vi.mock('@/lib/editor-deferred-code', () => {
  function Lazy(props: { segment?: string }) {
    return props.segment ? <p>Popover {props.segment}</p> : null;
  }
  return { LayersPanel: () => null, TidyUpPopover: Lazy, SessionPopover: Lazy };
});
vi.mock('@/components/panels/ItemToolsHost', () => ({ ItemToolsHost: () => null }));
vi.mock('@/components/panels/LazyExplorer', () => ({ LazyExplorer: () => null }));
vi.mock('@/components/canvas/view-readers', () => ({ ViewMinimap: () => null }));
vi.mock('@/components/primitives/AreaErrorBoundary', () => ({
  AreaErrorBoundary: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('./usePaletteChrome', () => ({
  usePaletteChrome: () => ({ paletteTheme: { elementStroke: '#000' }, paletteTint: null }),
}));
vi.mock('./useCanvasToolPanels', () => ({ useCanvasToolPanels: () => ({}) }));

const tools = { open: null as string | null };
vi.mock('@liveworkspace/workbench/components/chrome/tool-view-portal', () => {
  const ctx = { back: () => {}, close: () => {}, sheet: false, nest: () => {} };
  return {
    useToolView: (id: string) => (id === tools.open ? { ctx } : null),
    useToolViewOpen: (id: string) => id === tools.open,
    ToolViewPortal: ({ id, children }: { id: string; children: (c: typeof ctx) => ReactNode }) =>
      id === tools.open ? children(ctx) : null,
  };
});

import { useCanvasChromePanels } from './useCanvasChromePanels';

afterEach(cleanup);

function Chrome({ zen }: { zen: boolean; segment: string | null }) {
  const props = {
    activeDockPanel: null,
    activeDockAnchor: null,
    setActiveDockPanel: () => {},
    setActiveDockAnchor: () => {},
    elements: [],
    commentRows: [],
    actionRows: [],
    readOnly: false,
    selfParticipant: { id: 'u1', name: 'Ann' },
    sessionTools: { timer: null },
    zenMode: zen,
    editorMode: 'workshop',
  } as unknown as CanvasChromeProps;
  const { sessionPopoverEl } = useCanvasChromePanels({
    props,
    renameCurrent: { nonce: 0 } as never,
    stripTools: { timer: true, vote: true, poll: true, pinned: true },
    // Zen is chrome hidden here (CanvasChrome's `chromeHidden = zenMode`).
    chromeHidden: zen,
    isMobile: false,
    panelWiringFor: (() => ({ position: null, onReset: () => {} })) as never,
    panelsOn: { layers: true, collaborate: true },
  });
  return <>{sessionPopoverEl}</>;
}

describe('the session popovers in Zen', () => {
  it.each(['session-timer', 'session-vote', 'session-poll'])('opens %s in Zen', async (segment) => {
    tools.open = segment;
    render(<Chrome zen segment={segment} />);
    expect(await screen.findByText(`Popover ${segment}`)).toBeTruthy();
  });

  it('opens outside Zen as before, and nothing with no tool pressed', async () => {
    tools.open = 'session-timer';
    const view = render(<Chrome zen={false} segment="session-timer" />);
    expect(await screen.findByText('Popover session-timer')).toBeTruthy();
    tools.open = null;
    view.rerender(<Chrome zen segment={null} />);
    expect(screen.queryByText(/Popover/)).toBeNull();
  });
});
