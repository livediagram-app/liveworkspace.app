// @vitest-environment jsdom
// Where a site's panels open (docs/specs/004-interface-design/site-editor.md "The chrome"): one panel at a time at the
// right on a desktop, bottom sheets on a phone, Start a Site on a tab with no site, and the editor opening on the
// breakpoint the site was left at.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';

const ctx = {
  site: null as ReturnType<typeof blankSite> | null,
  tabId: 't1' as string | null,
  canEdit: true,
};
const state: {
  phone: boolean;
  lane: boolean;
  content: string | null;
  viewport?: { get: () => unknown } | undefined;
} = {
  phone: false,
  lane: false,
  content: null,
};
const view = { fit: vi.fn(), focus: vi.fn(), section: vi.fn() };
const threads = { canComment: true, open: vi.fn(() => true) };
const keys = {
  site: vi.fn<(on: boolean) => void>(),
  view: vi.fn<(on: boolean) => void>(),
  comment: vi.fn<(on: boolean) => void>(),
};

const stub = (name: string) => () => <div data-stub={name} />;
vi.mock('./useSite', () => ({ useSite: () => ctx }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => state.phone,
}));
vi.mock('./chrome/right-panel', async (orig) => ({
  ...(await orig<object>()),
  useSiteRightPanel: () => ({ lane: state.lane, width: 320, content: state.content }),
}));
vi.mock('./chrome/useOneSiteTab', () => ({ useOneSiteTab: vi.fn() }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ siteId: 'd1', viewport: state.viewport }),
}));
vi.mock('./site-view', () => ({
  useSiteView: () => view,
  siteFitRef: { current: null as null | (() => void) },
  zoomIsFit: () => true,
  refitKeepsScroll: () => false,
}));
vi.mock('./useSiteKeys', () => ({
  useSiteKeys: (on: boolean) => keys.site(on),
  useSiteViewKeys: (on: boolean) => keys.view(on),
}));
vi.mock('./comments/useSectionThreads', () => ({ useSectionThreads: () => threads }));
vi.mock('./comments/useSiteCommentKeys', () => ({
  useSiteCommentKeys: (on: boolean) => keys.comment(on),
}));
vi.mock('./pages/SitePagesSheet', () => ({ SitePagesSheet: stub('pages-sheet') }));
vi.mock('./style/SiteStyle', () => ({ SiteStyle: stub('style') }));
vi.mock('./RemixSheet', () => ({ RemixSheet: stub('remix') }));
vi.mock('./SiteDesignPanel', () => ({ SiteDesignPanel: stub('design') }));
vi.mock('./CompareBar', () => ({ CompareBar: stub('compare') }));
vi.mock('./connected/ConnectContentSheet', () => ({ ConnectContentSheet: stub('connect') }));
// Start a Site loads on demand (next/dynamic): its stand-in draws at once.
vi.mock('next/dynamic', () => ({ default: () => stub('start') }));
vi.mock('@/components/start/EditorStartPanels', () => ({
  EditorStartPanels: stub('start-panels'),
}));
vi.mock('./comments/SectionThreadPopover', () => ({ SectionThreadPopover: stub('popover') }));
vi.mock('./comments/SectionMenu', () => ({ SectionMenu: stub('menu') }));
vi.mock('./comments/CommentModePill', () => ({ CommentModePill: stub('pill') }));

const { SitePanels } = await import('./SitePanels');
const { siteFitRef } = await import('./site-view');
const { siteThreadRoute } = await import('./comments/site-thread-route');

const has = (name: string) => document.querySelector(`[data-stub="${name}"]`) !== null;

beforeEach(() => {
  vi.useFakeTimers();
  resetSiteEditorForTests();
  vi.clearAllMocks();
  ctx.site = blankSite('Shop');
  ctx.tabId = 't1';
  ctx.canEdit = true;
  state.phone = false;
  state.lane = false;
  state.content = null;
  localStorage.clear();
  threads.canComment = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a tab with no site', () => {
  it('starts one for an Editor, and shows everyone else the empty-canvas card', () => {
    ctx.site = null;
    render(<SitePanels />);
    expect(has('start')).toBe(true);
    cleanup();
    ctx.canEdit = false;
    render(<SitePanels />);
    expect(has('start-panels')).toBe(true);
  });

  it('draws nothing without a tab', () => {
    ctx.tabId = null;
    expect(render(<SitePanels />).container.firstChild).toBeNull();
  });
});

describe('the right panel', () => {
  it('holds one thing at a time, for an Editor', () => {
    const { rerender } = render(<SitePanels />);
    expect(has('design')).toBe(false);
    for (const [panel, stubName] of [
      ['style', 'style'],
      ['connect', 'connect'],
    ] as const) {
      act(() => setSiteEditor({ panel, selection: null }));
      rerender(<SitePanels />);
      expect(has(stubName)).toBe(true);
    }
    act(() => setSiteEditor({ panel: null, selection: { sectionId: 's1' } }));
    rerender(<SitePanels />);
    expect(has('design')).toBe(true);
    expect(has('popover') && has('menu') && has('pill')).toBe(true);
  });

  it.each([false, true])('gives way to Style, and back to a new selection (phone: %s)', (phone) => {
    state.phone = phone;
    render(<SitePanels />);
    const select = () =>
      setSiteEditor({ selection: { sectionId: 's1' }, ...(phone ? { panel: 'design' } : {}) });
    act(select);
    expect(has('design')).toBe(true);
    act(() => setSiteEditor({ panel: 'style' }));
    expect(has('style')).toBe(true);
    expect(has('design')).toBe(false);
    act(select);
    expect(has('style')).toBe(false);
    expect(has('design')).toBe(true);
  });

  it('opens none of them for anyone who cannot edit', () => {
    ctx.canEdit = false;
    setSiteEditor({ panel: 'style', selection: { sectionId: 's1' } });
    render(<SitePanels />);
    for (const n of ['style', 'connect', 'design']) expect(has(n)).toBe(false);
  });

  it('keeps the lane free on a wide window while the panel is open, none while shut, and shows Compare', () => {
    state.lane = true;
    const { container, rerender } = render(<SitePanels />);
    act(() => setSiteEditor({ compare: ctx.site }));
    const lane = () => container.querySelector<HTMLElement>('[data-site-right-lane]')!;
    expect(lane().style.width).toBe('0px');
    expect(lane().dataset.open).toBeUndefined();
    expect(has('compare')).toBe(true);
    state.content = 'design';
    rerender(<SitePanels />);
    expect(lane().style.width).toBe('320px');
    expect(lane().dataset.open).toBe('');
  });
});

describe('a phone', () => {
  it('opens Pages, Remix and Design as sheets', () => {
    state.phone = true;
    const { rerender } = render(<SitePanels />);
    expect(siteEditorState().breakpoint).toBe('phone');
    act(() => setSiteEditor({ panel: 'pages' }));
    rerender(<SitePanels />);
    expect(has('pages-sheet')).toBe(true);
    act(() => setSiteEditor({ panel: 'remix' }));
    rerender(<SitePanels />);
    expect(has('remix')).toBe(true);
    act(() => setSiteEditor({ panel: 'design', selection: { sectionId: 's1' } }));
    rerender(<SitePanels />);
    expect(has('design')).toBe(true);
    act(() => setSiteEditor({ panel: null }));
    rerender(<SitePanels />);
    expect(has('design')).toBe(false);
  });
});

describe('opening a site', () => {
  it('opens on the device it was left at, framed to its first page, twice', () => {
    // The site's remembered device (site-frame.ts writeFrame, keyed by its id).
    localStorage.setItem('livesites:frame:d1', '{"device":"ipad","landscape":false}');
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    render(<SitePanels />);
    expect(siteEditorState().breakpoint).toBe('tablet');
    expect(siteEditorState().frame.device).toBe('ipad');
    expect(view.fit).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(400));
    expect(view.fit).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it('opens on Desktop when nothing was remembered, and does not frame a tab with no site', () => {
    ctx.site = null;
    render(<SitePanels />);
    expect(siteEditorState().breakpoint).toBe('desktop');
    expect(view.fit).not.toHaveBeenCalled();
  });

  it('fits again, gliding, when the Pages sidebar folds to its rail or opens', () => {
    state.viewport = { get: () => ({}), subscribe: () => () => {} } as never;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    render(<SitePanels />);
    act(() => void vi.advanceTimersByTime(400));
    // Opened as the person left it (the window decides until they choose): here, the sidebar.
    act(() => setSiteEditor({ pagesCollapsed: false }));
    view.fit.mockClear();
    act(() => setSiteEditor({ pagesCollapsed: true }));
    expect(view.fit).toHaveBeenCalledWith(siteEditorState().pageId, true, false);
    view.fit.mockClear();
    act(() => setSiteEditor({ pagesCollapsed: false }));
    expect(view.fit).toHaveBeenCalledWith(siteEditorState().pageId, true, false);
    vi.unstubAllGlobals();
    state.viewport = undefined;
  });

  it('hands the editor its Fit and its keys while a site is open, and takes them back', () => {
    const { unmount } = render(<SitePanels />);
    expect(siteFitRef.current).toBeTypeOf('function');
    siteFitRef.current!();
    expect(view.fit).toHaveBeenCalledWith(siteEditorState().pageId);
    expect(keys.site).toHaveBeenLastCalledWith(true);
    expect(keys.view).toHaveBeenLastCalledWith(true);
    expect(keys.comment).toHaveBeenLastCalledWith(true);
    unmount();
    expect(siteFitRef.current).toBeNull();
    expect(siteThreadRoute.current).toBeNull();
  });

  it('keeps the section keys to an Editor, and the comment key to who may comment', () => {
    ctx.canEdit = false;
    threads.canComment = false;
    render(<SitePanels />);
    expect(keys.site).toHaveBeenLastCalledWith(false);
    expect(keys.view).toHaveBeenLastCalledWith(true);
    expect(keys.comment).toHaveBeenLastCalledWith(false);
  });

  it('opens the thread a host id names on its section', () => {
    render(<SitePanels />);
    const route = siteThreadRoute.current!;
    expect(route('not-a-thread')).toBe(false);
    expect(threads.open).not.toHaveBeenCalled();
  });
});
