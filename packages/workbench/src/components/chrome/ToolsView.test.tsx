// @vitest-environment jsdom
// A tool inside Tools (ToolsView.tsx): off a phone as tall as its body, never past the room above the Tools button; in
// a phone's drawer at least the list's height.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TOOLS_BACK_LABEL,
  TOOLS_LINE,
  TOOLS_TITLE,
  ToolsHeader,
  ToolsView,
  drawerRoomPx,
} from './ToolsView';

afterEach(cleanup);

const view = () => document.querySelector<HTMLElement>('[data-tools-view]')!;

describe('ToolsView', () => {
  it('is as tall as its body off a phone (Thomas, 2026-12-18)', () => {
    render(
      <ToolsView id="session-timer" label="Timer" tall={false} sheet={false} waiting={false} fit />,
    );
    expect(view().style.height).toBe('');
    expect(view().style.minHeight).toBe('');
    expect(view().className).not.toContain('min-h-[calc');
  });

  // Work Tracker 1531: on a short window (1280 by 720) Ask AI's question box fell below Tools' edge. The view is never
  // taller than the room the popover has under the band, so its foot stays in view and its content scrolls.
  it('never grows past the room above the Tools button', () => {
    render(
      <ToolsView
        id="ask-ai"
        label="Ask AI"
        tall={false}
        sheet={false}
        waiting={false}
        floorPx={900}
      >
        <form data-ask-composer="" />
      </ToolsView>,
    );
    expect(view().style.maxHeight).toBe('calc(var(--anchored-room, 100dvh) - 104px)');
    // The tool's own scroller takes what does not fit.
    expect(view().firstElementChild?.className).toContain('min-h-0');
    expect(view().firstElementChild?.className).toContain('overflow-y-auto');
  });

  // Work Tracker 1976: an `sr-only` word inside a long list is absolutely placed. With the popover its containing block it
  // hung below the tool's scroller and gave the popover a second scrollbar; the scroller holds it instead.
  it('holds a tool’s absolutely placed parts inside its own scroller, so Tools never scrolls twice', () => {
    render(
      <ToolsView
        id="diagram-check"
        label="Diagram Check"
        tall={false}
        sheet={false}
        waiting={false}
        fit
      >
        <span className="sr-only">Suggestion: </span>
      </ToolsView>,
    );
    const scroller = view().querySelector<HTMLElement>('[data-tools-view-scroller]')!;
    expect(scroller.className.split(' ')).toContain('relative');
    expect(scroller.className).toContain('overflow-y-auto');
    expect(scroller.contains(screen.getByText('Suggestion:'))).toBe(true);
  });

  it('grows with a phone’s drawer, at least the list’s height', () => {
    render(
      <ToolsView
        id="item-history"
        label="History"
        tall={false}
        sheet
        waiting={false}
        floorPx={260}
      />,
    );
    expect(view().style.minHeight).toBe('260px');
    expect(view().style.height).toBe('');
  });

  // Work Tracker 1931 browser check: the list's height, measured with the drawer's grab handle above it, was taller than
  // the room under the band, so Forecast's and History's pinned footers sat 29 px under a phone's edge.
  it('never runs past a phone drawer’s foot, its safe area left clear', () => {
    const rect = (top: number) => () => ({ top }) as DOMRect;
    const drawer = document.createElement('div');
    drawer.setAttribute('data-phone-drawer', '');
    drawer.style.maxHeight = '717px';
    drawer.style.paddingBottom = '34px';
    drawer.getBoundingClientRect = rect(127);
    document.body.append(drawer);
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(rect(260));
    drawer.getBoundingClientRect = rect(127);
    render(
      <ToolsView id="forecast" label="Forecast" tall={false} sheet waiting={false} floorPx={613}>
        <div data-tool-footer="" />
      </ToolsView>,
      { container: drawer },
    );
    // 717 tall, less 133 above the view, the 34 px inset and the 4 px pad.
    expect(view().style.maxHeight).toBe('546px');
    // min(613px, 546px), as the browser folds it.
    expect(view().style.minHeight).toBe('calc(546px)');
    // Dragged shorter: the room follows.
    drawer.style.height = '600px';
    fireEvent(window, new Event('resize'));
    expect(view().style.maxHeight).toBe('429px');
    expect(drawerRoomPx(document.createElement('div'))).toBeNull();
    spy.mockRestore();
    drawer.remove();
  });

  it('keeps Tools’ own floor in a drawer with no list height yet, capped at the room', () => {
    const drawer = document.createElement('div');
    drawer.setAttribute('data-phone-drawer', '');
    drawer.style.maxHeight = '400px';
    document.body.append(drawer);
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(() => ({ top: 0 }) as DOMRect);
    render(<ToolsView id="vote" label="Vote" tall={false} sheet waiting={false} />, {
      container: drawer,
    });
    expect(view().style.minHeight).toBe('min(-104px + min(500px, 100dvh - 2rem), 396px)');
    // A drawer with no room left: no cap.
    drawer.style.maxHeight = '2px';
    fireEvent(window, new Event('resize'));
    expect(view().style.maxHeight).toBe('');
    spy.mockRestore();
    drawer.remove();
  });
});

describe('ToolsHeader', () => {
  it('names Tools on the list, its mark in place and no way back', () => {
    render(<ToolsHeader titleId="t" tool={null} onBack={() => {}} sheet={false} />);
    expect(screen.getByRole('heading', { name: TOOLS_TITLE })).toBeTruthy();
    expect(screen.getByText(TOOLS_LINE)).toBeTruthy();
    expect(document.querySelector('[data-dialog-hero-mark="tools"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: TOOLS_BACK_LABEL })).toBeNull();
  });

  it('names the tool and its line on a tool, the mark a back button to Tools', () => {
    const onBack = vi.fn();
    render(
      <ToolsHeader
        titleId="t"
        tool={{ label: 'History', description: 'Who changed what, and when.' }}
        onBack={onBack}
        sheet
      />,
    );
    expect(screen.getByRole('heading', { name: 'History' })).toBeTruthy();
    expect(screen.getByText('Who changed what, and when.')).toBeTruthy();
    // The art stays Tools' pegboard for every tool, as Tab Style keeps its own.
    expect(document.querySelector('[data-dialog-hero-art="tools"]')).not.toBeNull();
    expect(document.querySelector('[data-dialog-hero-mark]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Tools' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
