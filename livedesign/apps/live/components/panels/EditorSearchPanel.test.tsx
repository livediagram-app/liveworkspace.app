// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The panel itself is lazy (next/dynamic); a stub captures the props the editor wires.
const opened = vi.hoisted(() => vi.fn());
const panelProps = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));
vi.mock('next/dynamic', () => ({
  default: () => (props: Record<string, unknown>) => {
    panelProps.current = props;
    return null;
  },
}));
// The editor's context, with a field or two set per test.
const context = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/app/design/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    searchOpen: true,
    designList: [],
    folders: [{ id: 'f 1', name: 'Plans' }],
    sharedDesigns: [],
    teams: [],
    teamFolders: [],
    teamDesigns: [],
    tabs: [],
    activeId: 't1',
    openDesign: opened,
    setActiveId: vi.fn(),
    setSelectedId: vi.fn(),
    isReadOnly: true,
    setSearchOpen: vi.fn(),
    openSettingsAt: vi.fn(),
    ...context.current,
  }),
}));
vi.mock('@/hooks/canvas/useEditorCommands', () => ({
  useEditorCommands: () => ({ commandItems: [], runCommand: vi.fn() }),
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIconCatalogs', () => ({
  useIconCatalogs: () => undefined,
}));
vi.mock('@/components/palette/useEditorTileActions', () => ({ useEditorTileActions: () => ({}) }));

import { EditorSearchPanel } from './EditorSearchPanel';

afterEach(() => {
  vi.unstubAllGlobals();
  context.current = {};
});

// The editor's search panel (docs/specs/008-canvas/canvas-and-palette.md "Search panel").
describe('EditorSearchPanel', () => {
  it('opens a picked personal folder on the Explorer page', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { origin: 'https://example.test', assign });
    render(<EditorSearchPanel />);
    const onSelectFolder = panelProps.current?.onSelectFolder as ((id: string) => void) | undefined;
    expect(onSelectFolder).toBeTypeOf('function');
    onSelectFolder!('f 1');
    expect(assign).toHaveBeenCalledWith('/explorer/folder?id=f%201');
  });

  // Work Tracker #63: a result from every app opens in its own app; one of this app's opens here.
  it("opens another app's item in that app, and one of its own here", () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { origin: 'https://example.test', assign });
    render(<EditorSearchPanel />);
    const pick = panelProps.current?.onSelectWorkspaceItem as (item: {
      id: string;
      app: string;
      sharedVia: string | null;
    }) => void;
    expect((panelProps.current?.workspace as { client: unknown } | undefined)?.client).toBeTruthy();
    // The blog's articles too (Work Tracker 2124).
    expect(panelProps.current?.searchBlog).toBe(true);
    pick({ id: 'x 1', app: 'livediagram', sharedVia: null });
    expect(assign).toHaveBeenCalledWith(expect.stringContaining('x%201'));
    expect(assign.mock.calls[0]![0]).toMatch(/^https:\/\/www\.livediagram\.app\//);
    pick({ id: 'own', app: 'livedesign', sharedVia: 'code-1' });
    expect(opened).toHaveBeenCalledWith('own', 'code-1');
    pick({ id: 'mine', app: 'livedesign', sharedVia: null });
    expect(opened).toHaveBeenLastCalledWith('mine', undefined);
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Search panel": Add to canvas offers the current page's palette.
  it("offers to add only what the current tab's palette offers", () => {
    const itemIds = (kind: string) => {
      context.current = {
        isReadOnly: false,
        tabs: [{ id: 't1', pages: [{ id: 'p1', kind }] }],
      };
      render(<EditorSearchPanel />);
      return (panelProps.current?.paletteItems as { id: string }[] | undefined)?.map((i) => i.id);
    };
    const logo = itemIds('logo');
    expect(logo).toContain('tile:logo:pen');
    expect(logo).not.toContain('shape:bar-chart');
    const wireframe = itemIds('wireframe');
    expect(wireframe).toContain('shape:square:wf-button');
    expect(wireframe).not.toContain('tile:logo:pen');
    // A model tab's strip holds the 3D tools in place of the palette: nothing from it to add.
    expect(itemIds('model')).toBeUndefined();
    expect(panelProps.current?.onAddPaletteItem).toBeUndefined();
  });
});
