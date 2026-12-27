// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// liveworkspace/docs/specs/004-index/footer-tools-menu.md "Opens at its final size" (Work Tracker 1959): the tools the
// editor draws inside Tools (Layers, Tidy, the session tools' Timer, Vote and Poll, Slide Deck) are prefetched lazy
// panels. Once the idle prefetch has their code, a first open (a pinned button's) draws the tool itself in its first
// commit, never its skeleton first, so Tools shows it at one height from its first frame. Each body is a stub here.

vi.mock('@/components/panels/LayersPanel', () => ({ LayersPanel: () => <p>Layers body</p> }));
vi.mock('@/components/canvas/TidyUpPopover', () => ({ TidyUpPopover: () => <p>Tidy body</p> }));
vi.mock('@/components/canvas/SessionPopover', () => ({
  SessionPopover: ({ segment }: { segment: string }) => <p>Session body {segment}</p>,
}));
vi.mock('@/components/canvas/tool-panels', () => ({
  SlideDeckPanel: () => <p>Slide Deck body</p>,
}));

afterEach(cleanup);

const busy = () => document.querySelector('[aria-busy="true"]');

describe('the tools the editor draws inside Tools', () => {
  it('draws its skeleton when opened before its code is in', async () => {
    vi.resetModules();
    const { SessionPopover } = await import('./editor-deferred-code');
    const Panel = SessionPopover as unknown as (p: { segment: string }) => ReactNode;
    render(<Panel segment="session-timer" />);
    expect(busy()).not.toBeNull();
    expect(await screen.findByText('Session body session-timer')).toBeTruthy();
  });

  it('is in the idle prefetch, and once prefetched draws the tool in its first commit, never the skeleton', async () => {
    vi.resetModules();
    const code = await import('./editor-deferred-code');
    const tools = [
      [code.LayersPanel, 'Layers body', {}],
      [code.TidyUpPopover, 'Tidy body', {}],
      [code.SessionPopover, 'Session body session-vote', { segment: 'session-vote' }],
      [code.SessionPopover, 'Session body session-poll', { segment: 'session-poll' }],
      [code.SlideDeckPanel, 'Slide Deck body', {}],
    ] as const;
    for (const [panel] of tools) expect(code.EDITOR_SURFACE_CODE).toContain(panel.preload);
    // These alone, not the whole prefetch: loading every surface's real code takes seconds.
    await Promise.all(tools.map(([panel]) => panel.preload()));
    for (const [panel, text, props] of tools) {
      const Panel = panel as unknown as (p: object) => ReactNode;
      render(<Panel {...props} />);
      // Synchronously, in the render's own commit.
      expect(screen.getByText(text)).toBeTruthy();
      expect(busy()).toBeNull();
      cleanup();
    }
  });
});
