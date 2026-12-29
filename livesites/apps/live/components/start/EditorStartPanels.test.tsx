// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyCardDismissed } from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import type { TemplateKind } from '@livesites/templates';
import { EditorStartPanels } from './EditorStartPanels';

// docs/specs/007-editor/start-diagramming.md "The first page": picking a blank closes
// the start as the × does; a template with content leaves the start to go with the emptiness.

const chooseTemplate = vi.fn(async (_kind: TemplateKind) => {});

vi.mock('@/app/site/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    hydrated: true,
    zenMode: false,
    embedMode: false,
    pendingDraw: null,
    isReadOnly: false,
    activeTabConnected: false,
    activeTabLoadState: 'ready',
    editorMode: { mode: 'pages' },
    siteId: 'd1',
    activeTab: { id: 't1', name: 'Tab 1', elements: [] },
    chooseTemplate,
  }),
}));

vi.mock('@/components/start/useTemplatePickMove', () => ({
  useTemplatePickMove: () => () => {},
}));

vi.mock('@/components/start/StartAgainTray', () => ({ StartAgainTray: () => null }));

// The start itself is loaded lazily (next/dynamic); a stand-in exposes its onTemplate.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Start(props: { onTemplate: (kind: TemplateKind) => void }): ReactNode {
      return (
        <>
          <button onClick={() => props.onTemplate('blank-wireframe-browser')}>
            Blank Desktop Page
          </button>
          <button onClick={() => props.onTemplate('wireframe-portfolio')}>Portfolio</button>
        </>
      );
    },
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  chooseTemplate.mockClear();
});

describe('EditorStartPanels picking a template', () => {
  it('a blank closes the start and still applies the pick', () => {
    render(<EditorStartPanels />);
    fireEvent.click(screen.getByText('Blank Desktop Page'));
    expect(emptyCardDismissed('t1:pages')).toBe(true);
    expect(chooseTemplate).toHaveBeenCalledWith('blank-wireframe-browser');
  });

  it('a template with content leaves the start open, for its content to close', () => {
    render(<EditorStartPanels />);
    fireEvent.click(screen.getByText('Portfolio'));
    expect(emptyCardDismissed('t1:pages')).toBe(false);
    expect(chooseTemplate).toHaveBeenCalledWith('wireframe-portfolio');
  });
});
