// @vitest-environment jsdom
// The switch (docs/specs/040-publishing/site-dashboard.md "The switch", "Who sees it").
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { bindPublishSite, resetPublishStore } from '@/components/publish/publish-store';
import { publishAccess } from '@/lib/publish-access';
import {
  resetSiteEditor,
  resetSiteEditorForTests,
  setSiteEditor,
  siteEditorState,
} from '../site-editor-store';
import { showSiteView, useSiteViewSwitch } from './useSiteViewSwitch';

const ctx = { site: blankSite('Shop') as ReturnType<typeof blankSite> | null, canEdit: true };
vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const who = { ownerId: 'u', shareCode: null };
beforeEach(() => {
  resetPublishStore();
  resetSiteEditorForTests();
  ctx.site = blankSite('Shop');
  ctx.canEdit = true;
});
afterEach(cleanup);

describe('who has the dashboard', () => {
  it('an Editor of a site saved to the cloud', () => {
    bindPublishSite('s1', who, true);
    const { result } = renderHook(() => useSiteViewSwitch());
    expect(result.current).toEqual({ available: true, view: 'pages', dashboard: false });
    act(() => showSiteView('dashboard'));
    expect(result.current.dashboard).toBe(true);
    // The role goes: so does the dashboard.
    act(() => bindPublishSite('s1', who, false));
    expect(result.current).toEqual({ available: false, view: 'pages', dashboard: false });
  });

  it('nobody who may not publish', () => {
    const session = { hydrated: true, siteId: 's1', isOffline: false, tabScope: null };
    expect(publishAccess({ ...session, level: 'participate' }).publish).toBe(false);
    expect(publishAccess({ ...session, level: 'view' }).publish).toBe(false);
    expect(publishAccess({ ...session, level: 'edit', tabScope: 't1' }).publish).toBe(false);
    setSiteEditor({ view: 'dashboard' });
    // Nothing bound: an Offline site, or a Viewer.
    expect(renderHook(() => useSiteViewSwitch()).result.current.dashboard).toBe(false);
    bindPublishSite('s1', who, true);
    ctx.canEdit = false;
    expect(renderHook(() => useSiteViewSwitch()).result.current.available).toBe(false);
  });
});

describe('going between them', () => {
  it('puts away what is open on the page, and keeps the page itself', () => {
    setSiteEditor({ pageId: 'menu', selection: { sectionId: 'a' }, panel: 'style' });
    setSiteEditor({ selection: { sectionId: 'a' }, commenting: true });
    setSiteEditor({ view: 'dashboard' });
    expect(siteEditorState()).toMatchObject({
      view: 'dashboard',
      pageId: 'menu',
      selection: null,
      panel: null,
      commenting: false,
    });
    setSiteEditor({ view: 'pages' });
    expect(siteEditorState()).toMatchObject({ view: 'pages', pageId: 'menu' });
  });

  it('goes back to Pages for anything about a page', () => {
    for (const patch of [
      { pageId: 'menu' },
      { selection: { sectionId: 'a' } },
      { panel: 'style' as const },
      { addingPage: { parentId: null } },
    ]) {
      setSiteEditor({ view: 'dashboard' });
      setSiteEditor(patch);
      expect(siteEditorState().view).toBe('pages');
    }
    setSiteEditor({ view: 'dashboard' });
    setSiteEditor({ pagesCollapsed: true, selection: null, scheme: 'dark' });
    expect(siteEditorState().view).toBe('dashboard');
    resetSiteEditor();
    expect(siteEditorState().view).toBe('pages');
  });
});
