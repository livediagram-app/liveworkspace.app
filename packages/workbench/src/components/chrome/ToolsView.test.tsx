// @vitest-environment jsdom
// A tool inside Tools (ToolsView.tsx): off a phone as tall as its body, never past the room above the Tools button; in
// a phone's drawer at least the list's height.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOOLS_BACK_LABEL, TOOLS_LINE, TOOLS_TITLE, ToolsHeader, ToolsView } from './ToolsView';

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
