// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyCardDismissed } from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import type { TemplateKind } from '@livedesign/templates';
import { EditorStartPanels } from './EditorStartPanels';

// docs/specs/007-editor/start-diagramming.md "The first page": picking a blank closes
// the start as the × does; a template with content leaves the start to go with the emptiness.

const chooseTemplate = vi.fn(async (_kind: TemplateKind) => {});
// The active tab's load and the person's role, as each test sets them; and the lazy panels whose code was fetched.
const tab = vi.hoisted(() => ({
  loadState: 'ready',
  readOnly: false,
  addContent: false,
  createBlocked: false,
}));
const preloaded = vi.hoisted((): string[] => []);

vi.mock('@/app/design/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    hydrated: true,
    zenMode: false,
    embedMode: false,
    pendingDraw: null,
    isReadOnly: tab.readOnly,
    activeTabConnected: false,
    activeTabLoadState: tab.loadState,
    editorMode: { mode: 'pages' },
    designId: 'd1',
    can: { level: tab.readOnly ? 'view' : 'edit', addContent: tab.addContent },
    createBlocked: tab.createBlocked,
    activeTab: { id: 't1', name: 'Tab 1', elements: [] },
    chooseTemplate,
  }),
}));

vi.mock('@/components/start/useTemplatePickMove', () => ({
  useTemplatePickMove: () => () => {},
}));

vi.mock('@/components/start/StartAgainTray', () => ({ StartAgainTray: () => null }));

// The start itself is loaded lazily (a lazy panel); a stand-in exposes its onTemplate.
vi.mock('@liveworkspace/ui/lazy-panel', () => ({
  lazyPanel: (name: string) =>
    Object.assign(
      function Start(props: {
        onTemplate: (kind: TemplateKind) => void;
        participant?: boolean;
      }): ReactNode {
        if (name === 'EmptyCanvasBanner')
          return <p>{props.participant ? 'May add' : 'Looks only'}</p>;
        return (
          <>
            <button onClick={() => props.onTemplate('blank-logo')}>Blank Logo</button>
            <button onClick={() => props.onTemplate('logo-design')}>Logo Design</button>
          </>
        );
      },
      {
        preload: () => {
          preloaded.push(name);
          return Promise.resolve();
        },
      },
    ),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  chooseTemplate.mockClear();
  preloaded.length = 0;
  tab.loadState = 'ready';
  tab.readOnly = false;
  tab.addContent = false;
  tab.createBlocked = false;
});

describe('EditorStartPanels picking a template', () => {
  it('a blank closes the start and still applies the pick', () => {
    render(<EditorStartPanels />);
    fireEvent.click(screen.getByText('Blank Logo'));
    expect(emptyCardDismissed('t1:pages')).toBe(true);
    expect(chooseTemplate).toHaveBeenCalledWith('blank-logo');
  });

  it('a template with content leaves the start open, for its content to close', () => {
    render(<EditorStartPanels />);
    fireEvent.click(screen.getByText('Logo Design'));
    expect(emptyCardDismissed('t1:pages')).toBe(false);
    expect(chooseTemplate).toHaveBeenCalledWith('logo-design');
  });
});

// per-tab-storage.md "No blank gap before the start": while the tab loads, the code of what it shows once it lands is
// fetched, by role.
describe('EditorStartPanels while a tab loads', () => {
  it('fetches the template start for an Editor', () => {
    tab.loadState = 'loading';
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['StartFromTemplates']);
  });

  it('fetches the empty-canvas card for a Participant or Viewer', () => {
    tab.loadState = 'loading';
    tab.readOnly = true;
    render(<EditorStartPanels />);
    expect(preloaded).toEqual(['EmptyCanvasBanner']);
  });

  it('fetches nothing once the tab has loaded', () => {
    render(<EditorStartPanels />);
    expect(preloaded).toEqual([]);
  });
});

// liveworkspace/docs/specs/011-workbench/first-edit.md "The empty-canvas card": a Participant reads what they may add
// only while their palette is up and the tab takes it.
describe('EditorStartPanels, the empty-canvas card', () => {
  it.each([
    ['a Participant', { addContent: true, createBlocked: false }, 'May add'],
    ['a Participant on a locked tab', { addContent: true, createBlocked: true }, 'Looks only'],
    ['a Viewer', { addContent: false, createBlocked: false }, 'Looks only'],
  ])('says what %s can do', (_who, over, line) => {
    Object.assign(tab, { readOnly: true, ...over });
    render(<EditorStartPanels />);
    expect(screen.getByText(line)).toBeTruthy();
  });
});
