// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  ChromeToolsItem,
  ToolViewContext,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';

// Trace's row in Tools (docs/specs/008-canvas/trace.md "Where it sits", "Share roles", "On a phone"): offered or
// not, in Organise, kept open, stepping aside while a phone peeks, its view loaded when opened.

const door = vi.hoisted(() => ({
  published: [] as { key: string; items: readonly ChromeToolsItem[] }[],
}));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (key: string, items: readonly ChromeToolsItem[]) =>
    door.published.push({ key, items }),
}));
vi.mock('@/components/primitives/HelpArticleLink', () => ({
  HelpArticleLink: ({ article }: { article: string }) => <a href={`/help/${article}`}>Help</a>,
}));
vi.mock('./TracePanel', () => ({
  TracePanel: ({ sheet }: { sheet: boolean }) => <p>Trace panel {sheet ? 'sheet' : 'popover'}</p>,
}));

import { setTracePeek } from './trace-state';
import { TRACE_TOOL_ID, useTraceTool } from './useTraceTool';

const last = () => door.published.at(-1)!;

afterEach(() => {
  cleanup();
  door.published.length = 0;
  setTracePeek(false);
});

describe('useTraceTool', () => {
  it('publishes no row when not offered', () => {
    renderHook(() => useTraceTool({ offered: false }));
    expect(last()).toEqual({ key: TRACE_TOOL_ID, items: [] });
  });

  it('publishes its row in Organise, kept open, with its Help', () => {
    renderHook(() => useTraceTool({ offered: true }));
    const [item] = last().items;
    expect(item).toMatchObject({
      id: 'trace',
      group: 'canvas',
      label: 'Trace',
      description: 'See what a box depends on and affects.',
      keepOpen: true,
      stepAside: false,
    });
    item!.onSelect(null);
    render(<>{item!.help}</>);
    expect(screen.getByRole('link', { name: 'Help' }).getAttribute('href')).toBe('/help/trace');
  });

  it('steps aside while a phone peeks', () => {
    renderHook(() => useTraceTool({ offered: true }));
    act(() => setTracePeek(true));
    expect(last().items[0]!.stepAside).toBe(true);
  });

  it('loads its view when opened', async () => {
    renderHook(() => useTraceTool({ offered: true }));
    const ctx: ToolViewContext = { back: vi.fn(), close: vi.fn(), sheet: true, nest: vi.fn() };
    render(<>{last().items[0]!.view!(ctx)}</>);
    expect(await screen.findByText('Trace panel sheet')).toBeTruthy();
  });
});
