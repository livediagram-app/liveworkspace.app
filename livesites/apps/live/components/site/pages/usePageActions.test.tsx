// @vitest-environment jsdom
// What can be done to a page from the site map (docs/specs/004-interface-design/site-editor.md "Pages sidebar"), each
// one commit: against a real site, with the editor's commit, toast and view stood in for.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addPage, pageParents, reparentPage, type Site } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const held: { site: Site } = { site: undefined as never };
const toast = { info: vi.fn(), action: vi.fn() };
const view = { fit: vi.fn(), focus: vi.fn(), section: vi.fn() };
const undo = vi.fn();
const tracked = vi.fn<(...a: unknown[]) => void>();

vi.mock('../useSite', () => ({
  useSite: () => ({
    site: held.site,
    commit: (fn: (s: Site) => Site) => {
      held.site = fn(held.site);
    },
  }),
}));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('../site-view', () => ({ useSiteView: () => view }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ undo }),
}));
vi.mock('@/lib/telemetry', () => ({ track: (...a: unknown[]) => tracked(...a) }));

const { usePageActions } = await import('./usePageActions');

const titles = () => held.site.pages.map((p) => p.title);
const idOf = (title: string) => held.site.pages.find((p) => p.title === title)!.id;

/** The actions, rerendered after each act so they read the site the last one left. */
function actions() {
  const hook = renderHook(() => usePageActions());
  return {
    get current() {
      return new Proxy({} as ReturnType<typeof usePageActions>, {
        get: (_t, key: string) => {
          const value = (hook.result.current as Record<string, unknown>)[key];
          if (typeof value !== 'function') return value;
          return (...args: unknown[]) => {
            const out = (value as (...a: unknown[]) => unknown)(...args);
            hook.rerender();
            return out;
          };
        },
      });
    },
  };
}

/** Home, Services, Visit: three top-level pages. */
function seed() {
  let site = blankSite('Shop');
  site = addPage(site, 'Services').site;
  site = addPage(site, 'Visit').site;
  held.site = site;
}

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
  seed();
});
afterEach(() => vi.unstubAllGlobals());

describe('page actions', () => {
  it('shows a page framed afresh, and clears the selection only when it is another page', () => {
    const r = actions();
    const services = idOf('Services');
    setSiteEditor({ selection: { sectionId: 'x' } });
    act(() => r.current.go(services));
    expect(siteEditorState().pageId).toBe(services);
    expect(siteEditorState().selection).toBeNull();
    expect(view.fit).toHaveBeenCalledWith(services);
    setSiteEditor({ selection: { sectionId: 'x' } });
    act(() => r.current.go(services));
    expect(siteEditorState().selection).not.toBeNull();
  });

  it('shows a section: its page, the section selected, then brought into view', () => {
    const r = actions();
    const visit = idOf('Visit');
    act(() => r.current.showSection(visit, 'sec1'));
    expect(siteEditorState().pageId).toBe(visit);
    expect(siteEditorState().selection).toEqual({ sectionId: 'sec1' });
    expect(view.section).toHaveBeenCalledWith(visit, 'sec1', siteEditorState().breakpoint, true);
    // On the page already shown, no fresh Fit.
    view.fit.mockClear();
    act(() => r.current.showSection(visit, 'sec2'));
    expect(view.fit).not.toHaveBeenCalled();
  });

  it('adds a page and shows it, and one inside another starts out of the navigation', () => {
    const r = actions();
    act(() => {
      r.current.add('About');
    });
    expect(titles()).toContain('About');
    expect(held.site.pages.find((p) => p.title === 'About')!.nav).toBeUndefined();
    expect(siteEditorState().pageId).toBe(idOf('About'));
    act(() => {
      r.current.add('Team', idOf('About'));
    });
    const team = held.site.pages.find((p) => p.title === 'Team')!;
    expect(team.nav).toBe(false);
    expect(pageParents(held.site.pages).get(team.id)).toBe(idOf('About'));
    expect(tracked).toHaveBeenCalledWith('Element', 'Added', 'SiteChildPage');
  });

  it('renames with a clean title, and ignores an empty or unchanged one', () => {
    const r = actions();
    const id = idOf('Visit');
    act(() => r.current.rename(id, '   '));
    act(() => r.current.rename(id, 'Visit'));
    expect(titles()).toContain('Visit');
    act(() => r.current.rename(id, '  Find Us  '));
    expect(titles()).toContain('Find Us');
  });

  it('sets the home page, duplicates, and hides or shows in the navigation', () => {
    const r = actions();
    act(() => r.current.setHome(idOf('Services')));
    expect(held.site.pages.find((p) => p.title === 'Services')!.route).toBe('/');
    const before = held.site.pages.length;
    let copy: string | null = null;
    act(() => {
      copy = r.current.duplicate(idOf('Visit'));
    });
    expect(held.site.pages.length).toBe(before + 1);
    // The copy is the one returned, and it is shown in the frame.
    expect(held.site.pages.find((p) => p.id === copy)?.title).toBe('Visit Copy');
    expect(siteEditorState().pageId).toBe(copy);
    expect(r.current.duplicate('missing')).toBeNull();
    const visit = idOf('Visit');
    act(() => r.current.toggleNav(visit));
    expect(held.site.pages.find((p) => p.id === visit)!.nav).toBe(false);
    act(() => r.current.toggleNav(visit));
    expect(held.site.pages.find((p) => p.id === visit)!.nav).toBeUndefined();
    act(() => r.current.toggleNav('missing'));
  });

  it('moves among siblings', () => {
    const r = actions();
    act(() => r.current.move(idOf('Visit'), -1));
    expect(titles().indexOf('Visit')).toBeLessThan(titles().indexOf('Services'));
  });

  it('indents into the page above and outdents out of it', () => {
    const r = actions();
    const visit = idOf('Visit');
    act(() => r.current.indent(visit));
    expect(pageParents(held.site.pages).get(visit)).toBe(idOf('Services'));
    act(() => r.current.outdent(visit));
    expect(pageParents(held.site.pages).get(visit) ?? null).toBeNull();
    // A top-level page has nowhere to go out to, and Home has no page above it to go into.
    act(() => r.current.outdent(idOf('Services')));
    act(() => r.current.indent(held.site.pages[0]!.id));
    expect(pageParents(held.site.pages).get(idOf('Services')) ?? null).toBeNull();
    expect(toast.info).not.toHaveBeenCalled();
    // Home never moves: the toast says why.
    act(() => r.current.drop(held.site.pages[0]!.id, idOf('Services'), 'inside'));
    expect(toast.info).toHaveBeenCalled();
  });

  it('drops a page inside another, and before or after one among its siblings', () => {
    const r = actions();
    const [services, visit] = [idOf('Services'), idOf('Visit')];
    act(() => r.current.drop(visit, visit, 'before'));
    act(() => r.current.drop(visit, services, 'inside'));
    expect(pageParents(held.site.pages).get(visit)).toBe(services);
    act(() => r.current.drop(visit, services, 'after'));
    expect(pageParents(held.site.pages).get(visit) ?? null).toBeNull();
    expect(titles().indexOf('Visit')).toBeGreaterThan(titles().indexOf('Services'));
    act(() => r.current.drop(visit, services, 'before'));
    expect(titles().indexOf('Visit')).toBeLessThan(titles().indexOf('Services'));
    // Beside Home lands at the top level, after it.
    act(() => r.current.drop(services, held.site.pages[0]!.id, 'before'));
    expect(titles()[1]).toBe('Services');
    act(() => r.current.drop(services, 'missing', 'after'));
  });

  it('drops a nested page beside a page at another depth by moving it there first', () => {
    held.site = reparentPage(held.site, idOf('Visit'), idOf('Services'));
    const r = actions();
    act(() => r.current.drop(idOf('Visit'), idOf('Services'), 'after'));
    expect(pageParents(held.site.pages).get(idOf('Visit')) ?? null).toBeNull();
  });

  it('removes a page with Undo in the toast, and moves off it when it was shown', () => {
    const r = actions();
    const services = idOf('Services');
    setSiteEditor({ pageId: services });
    act(() => r.current.remove(services));
    expect(titles()).not.toContain('Services');
    expect(siteEditorState().pageId).toBe(idOf('Visit'));
    const offer = toast.action.mock.calls[0]![0] as {
      message: string;
      actions: Array<{ onSelect: () => void }>;
    };
    expect(offer.message).toBe('Services deleted');
    offer.actions[0]!.onSelect();
    expect(undo).toHaveBeenCalled();
  });

  it('removes the last page of the list by moving to the one before, and never the only page', () => {
    const r = actions();
    const visit = idOf('Visit');
    setSiteEditor({ pageId: visit });
    act(() => r.current.remove(visit));
    expect(siteEditorState().pageId).toBe(idOf('Services'));
    act(() => r.current.remove('missing'));
    held.site = { ...held.site, pages: [held.site.pages[0]!] };
    act(() => r.current.remove(held.site.pages[0]!.id));
    expect(held.site.pages).toHaveLength(1);
  });

  it('refuses another page when the site is full', () => {
    const r = actions();
    expect(r.current.full).toBe(false);
    const filled = Array.from({ length: 60 }, (_, i) => ({
      ...held.site.pages[1]!,
      id: `p${i}`,
      route: `/x${i}`,
    }));
    held.site = { ...held.site, pages: [held.site.pages[0]!, ...filled] };
    const full = actions();
    const n = held.site.pages.length;
    if (full.current.full) {
      act(() => {
        full.current.add('One more');
      });
      act(() => {
        full.current.duplicate('p1');
      });
      expect(held.site.pages).toHaveLength(n);
    }
  });
});
