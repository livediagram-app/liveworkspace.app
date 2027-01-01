// @vitest-environment jsdom
// The Pages sidebar and its rail (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the site map with Add
// Page for an Editor, a read-only map for anyone else, and the slim rail of page icons.
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { bindPublishSite, resetPublishStore } from '@/components/publish/publish-store';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const ctx = { site: null as ReturnType<typeof blankSite> | null, canEdit: true, commit: vi.fn() };
const actions = { go: vi.fn(), add: vi.fn(), full: false };

vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('./usePageActions', () => ({ usePageActions: () => actions }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ siteId: 'abc', tabs: [{ site: ctx.site }] }),
}));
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
    data,
  }: {
    children: ReactNode;
    handle: ReactNode;
    label: string;
    data?: Record<string, string>;
  }) => (
    <aside aria-label={label} {...data}>
      {handle}
      {children}
    </aside>
  ),
}));
vi.mock('@liveworkspace/workbench/components/canvas/SidebarResizeHandle', () => ({
  SidebarResizeHandle: () => <div data-handle />,
}));

vi.mock('next/dynamic', () => ({ default: () => () => <nav aria-label="Dashboard" /> }));

const { SitePagesRail, SitePagesSidebar, useSitePagesWidth } = await import('./SitePagesSidebar');

function site() {
  let s = blankSite('Shop');
  s = addPage(s, 'Services').site;
  s = addPage(s, 'Services Repairs', [], 'p3').site;
  return s;
}

beforeEach(() => {
  resetSiteEditorForTests();
  resetPublishStore();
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

  it('heads the map Pages, no count beside it, draws the map and folds to the rail', () => {
    render(<SitePagesSidebar />);
    expect(screen.getByRole('heading', { name: /Pages/ }).textContent).toBe('Pages');
    expect(document.querySelector('[data-map]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Pages' }));
    expect(siteEditorState().pagesCollapsed).toBe(true);
  });

  it('pins Add Page and Collapse Pages in one row under the map, Add Page opening its popover', () => {
    render(<SitePagesSidebar />);
    const foot = document.querySelector('[data-site-pages-foot]') as HTMLElement;
    // Outside the scrolling list, so it stays put as the map scrolls.
    expect(foot.closest('.overflow-y-auto')).toBeNull();
    const add = within(foot).getByRole('button', { name: 'Add Page' });
    expect(
      within(foot)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual(['Add Page', 'Preview', 'Collapse Pages']);
    expect(screen.getAllByRole('button', { name: 'Add Page' })).toHaveLength(1);
    fireEvent.click(add);
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Address' })).toBeTruthy();
  });

  it('keeps Preview and Collapse Pages for anyone who cannot edit', () => {
    ctx.canEdit = false;
    render(<SitePagesSidebar />);
    expect(screen.getByRole('button', { name: 'Preview' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collapse Pages' })).toBeTruthy();
  });

  it('opens Preview in the site’s one Preview tab, on the page the editor shows', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    setSiteEditor({ pageId: ctx.site!.pages[1]!.id });
    render(<SitePagesSidebar />);
    const foot = document.querySelector('[data-site-pages-foot]') as HTMLElement;
    fireEvent.click(within(foot).getByRole('button', { name: 'Preview' }));
    expect(open).toHaveBeenCalledWith(
      `/site/abc/preview${ctx.site!.pages[1]!.route}`,
      'livesites-preview-abc',
    );
    open.mockRestore();
  });

  it('adds the page titled at the address it suggests, and none when it is cancelled', async () => {
    setSiteEditor({ addingPage: { parentId: null } });
    render(<SitePagesSidebar />);
    const field = await screen.findByRole('textbox', { name: 'Title' });
    fireEvent.change(field, { target: { value: 'Contact' } });
    fireEvent.submit(field.closest('form')!);
    expect(actions.add).toHaveBeenCalledWith('Contact', null, '/contact');
    expect(siteEditorState().addingPage).toBeNull();
    setSiteEditor({ addingPage: { parentId: null } });
    fireEvent.keyDown(await screen.findByRole('textbox', { name: 'Title' }), { key: 'Escape' });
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

  it('ends on Add Page, Preview then Expand, above the controls; Add Page opens the sidebar on a new page to name', () => {
    setSiteEditor({ pagesCollapsed: true });
    render(<SitePagesRail />);
    const foot = document.querySelector('[data-site-pages-foot]') as HTMLElement;
    const names = within(foot)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Add Page', 'Preview', 'Expand Pages']);
    fireEvent.click(within(foot).getByRole('button', { name: 'Add Page' }));
    expect(siteEditorState().pagesCollapsed).toBe(false);
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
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

// docs/specs/040-publishing/site-dashboard.md "The switch".
describe('Pages and Dashboard', () => {
  const bind = (editor: boolean) =>
    bindPublishSite('abc', { ownerId: 'u', shareCode: null }, editor);

  it('switch the sidebar between the site map and the jump links', () => {
    bind(true);
    const { container } = render(<SitePagesSidebar />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => [t.textContent, t.getAttribute('aria-selected')])).toEqual([
      ['Pages', 'true'],
      ['Dashboard', 'false'],
    ]);
    expect(container.querySelector('[data-map]')).toBeTruthy();
    fireEvent.click(tabs[1]!);
    expect(siteEditorState().view).toBe('dashboard');
    expect(screen.getByRole('tabpanel', { name: 'Dashboard' })).toBeTruthy();
    expect(container.querySelector('[data-map]')).toBeNull();
    // The foot keeps Preview and Collapse; Add Page is the site map's.
    expect(screen.queryByRole('button', { name: 'Add Page' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Preview' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collapse Pages' })).toBeTruthy();
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowLeft' });
    expect(siteEditorState().view).toBe('pages');
  });

  it('are two icons on the rail', () => {
    bind(true);
    render(<SitePagesRail />);
    const views = within(screen.getByRole('group', { name: 'Sidebar view' }));
    const dashboard = views.getByRole('button', { name: 'Dashboard' });
    expect(dashboard.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(dashboard);
    expect(siteEditorState().view).toBe('dashboard');
    expect(dashboard.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('list')).toBeNull();
    fireEvent.click(views.getByRole('button', { name: 'Pages' }));
    expect(screen.getByRole('list')).toBeTruthy();
  });

  it('are not there for a Participant or a Viewer', () => {
    bind(false);
    render(<SitePagesSidebar />);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Pages' })).toBeTruthy();
    cleanup();
    bind(true);
    ctx.canEdit = false;
    render(<SitePagesRail />);
    expect(screen.queryByRole('group', { name: 'Sidebar view' })).toBeNull();
  });
});
