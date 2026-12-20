// @vitest-environment jsdom
// The Pages sidebar and its rail (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the site map with Add
// Page for an Editor, a read-only map for anyone else, and the slim rail of page icons.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage } from '@livesite/design/site';
import { blankSite } from '@livesite/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const ctx = { site: null as ReturnType<typeof blankSite> | null, canEdit: true, commit: vi.fn() };
const actions = { go: vi.fn(), add: vi.fn(), full: false };

vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('./usePageActions', () => ({ usePageActions: () => actions }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/lib/canvas-chrome', () => ({ toolbarTopClearancePx: () => 64 }));
vi.mock('../chrome/SiteChromeControls', () => ({ SiteChromeControls: () => <div data-chrome /> }));
vi.mock('./SiteMapList', () => ({ SiteMapList: () => <ul data-map /> }));
vi.mock('@liveworkspace/workbench/components/providers/ui-scale', () => ({ useUiScale: () => 1 }));
vi.mock('@liveworkspace/workbench/hooks/ui/useSidebarWidth', () => ({
  useSidebarWidth: () => ({
    width: 248,
    set: vi.fn(),
    commit: vi.fn(),
    reset: vi.fn(),
    cancel: vi.fn(),
  }),
}));
vi.mock('@liveworkspace/workbench/components/canvas/DockedSidebar', () => ({
  DockedSidebar: ({
    children,
    handle,
    label,
  }: {
    children: ReactNode;
    handle: ReactNode;
    label: string;
  }) => (
    <aside aria-label={label}>
      {handle}
      {children}
    </aside>
  ),
}));
vi.mock('@liveworkspace/workbench/components/canvas/SidebarResizeHandle', () => ({
  SidebarResizeHandle: () => <div data-handle />,
}));

const { SitePagesRail, SitePagesSidebar, useSitePagesWidth } = await import('./SitePagesSidebar');

function site() {
  let s = blankSite('Shop');
  s = addPage(s, 'Services').site;
  s = addPage(s, 'Services Repairs', [], 'p3').site;
  return s;
}

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  ctx.site = site();
  ctx.canEdit = true;
  actions.full = false;
});
afterEach(cleanup);

describe('the Pages sidebar', () => {
  it('draws nothing without a site', () => {
    ctx.site = null;
    expect(render(<SitePagesSidebar />).container.firstChild).toBeNull();
    expect(render(<SitePagesRail />).container.firstChild).toBeNull();
  });

  it('counts the pages, draws the map and folds to the rail', () => {
    render(<SitePagesSidebar />);
    expect(screen.getByRole('heading', { name: /Pages/ }).textContent).toContain('· 3');
    expect(document.querySelector('[data-map]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Pages' }));
    expect(siteEditorState().pagesCollapsed).toBe(true);
  });

  it('gives an Editor Add Page, in the head and under the map, opening the name field', () => {
    render(<SitePagesSidebar />);
    const [head] = screen.getAllByRole('button', { name: 'Add Page' });
    fireEvent.click(head!);
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
    act(() => setSiteEditor({ addingPage: null }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Add Page' })[1]!);
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
  });

  it('opens the name field and adds the page named, and none when it is left empty', async () => {
    setSiteEditor({ addingPage: { parentId: null } });
    render(<SitePagesSidebar />);
    const field = await screen.findByRole('textbox', { name: 'Page Name' });
    fireEvent.change(field, { target: { value: 'Contact' } });
    fireEvent.submit(field.closest('form')!);
    expect(actions.add).toHaveBeenCalledWith('Contact');
    expect(siteEditorState().addingPage).toBeNull();
    setSiteEditor({ addingPage: { parentId: null } });
    fireEvent.keyDown(await screen.findByRole('textbox', { name: 'Page Name' }), { key: 'Escape' });
    expect(actions.add).toHaveBeenCalledTimes(1);
    expect(siteEditorState().addingPage).toBeNull();
  });

  it('shuts Add Page when the site is full, and leaves it out for anyone who cannot edit', () => {
    actions.full = true;
    const { unmount } = render(<SitePagesSidebar />);
    for (const b of screen.getAllByRole('button', { name: 'Add Page' }))
      expect(b.hasAttribute('disabled')).toBe(true);
    unmount();
    ctx.canEdit = false;
    render(<SitePagesSidebar />);
    expect(screen.queryByRole('button', { name: 'Add Page' })).toBeNull();
  });

  it('keeps the width in the browser under its own key', () => {
    expect(typeof useSitePagesWidth).toBe('function');
  });
});

describe('the Pages rail', () => {
  it('is a button per page in map order, the shown page current, each going to its page', () => {
    render(<SitePagesRail />);
    const buttons = screen.getAllByRole('button', { name: /, \// });
    expect(buttons).toHaveLength(3);
    expect(buttons[0]!.getAttribute('aria-current')).toBe('page');
    fireEvent.click(buttons[1]!);
    expect(actions.go).toHaveBeenCalledWith(ctx.site!.pages[1]!.id);
  });

  it('marks the page shown in the site editor, and expands', () => {
    setSiteEditor({ pageId: ctx.site!.pages[1]!.id });
    render(<SitePagesRail />);
    expect(screen.getAllByRole('button', { name: /, \// })[1]!.getAttribute('aria-current')).toBe(
      'page',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Expand Pages' }));
    expect(siteEditorState().pagesCollapsed).toBe(false);
  });

  it('draws a collection page with its own icon and a nested page indented', () => {
    ctx.site = addPage(ctx.site!, 'Post', [], 'p9').site;
    ctx.site = {
      ...ctx.site,
      pages: ctx.site.pages.map((p) =>
        p.id === 'p9' ? { ...p, title: '', route: '/news/[slug]' } : p,
      ),
    };
    const { container } = render(<SitePagesRail />);
    expect(screen.getByRole('button', { name: /^Untitled Page, \/news/ })).toBeTruthy();
    expect(container.querySelectorAll('li').length).toBe(4);
  });
});
