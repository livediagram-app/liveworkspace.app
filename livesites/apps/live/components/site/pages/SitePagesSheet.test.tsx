// @vitest-environment jsdom
// The Pages sheet on a phone (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): Add Page and Preview
// side by side in its foot, Preview alone for anyone who cannot edit.
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, siteEditorState } from '../site-editor-store';

const ctx = { site: null as ReturnType<typeof blankSite> | null, canEdit: true, commit: vi.fn() };

vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('./usePageActions', () => ({
  usePageActions: () => ({ go: vi.fn(), add: vi.fn(), full: false }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ siteId: 'abc', tabs: [{ site: ctx.site }] }),
}));
vi.mock('../chrome/SiteChromeControls', () => ({ SiteChromeControls: () => <div data-chrome /> }));
vi.mock('./SiteMapList', () => ({ SiteMapList: () => <ul data-map /> }));
vi.mock('./AddPagePopover', () => ({ AddPagePopover: () => null }));
vi.mock('../site-ui', () => ({
  SitePanel: ({ children, footer }: { children: ReactNode; footer: ReactNode }) => (
    <section>
      {children}
      {footer}
    </section>
  ),
}));

const { SitePagesSheet } = await import('./SitePagesSheet');

beforeEach(() => {
  resetSiteEditorForTests();
  ctx.site = blankSite('Shop');
  ctx.canEdit = true;
});
afterEach(cleanup);

describe('the Pages sheet', () => {
  it('pins Add Page and Preview in one row, Preview opening the site’s one Preview tab', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<SitePagesSheet />);
    const foot = document.querySelector('[data-site-pages-foot]') as HTMLElement;
    expect(
      within(foot)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual(['Add Page', 'Preview']);
    fireEvent.click(within(foot).getByRole('button', { name: 'Add Page' }));
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
    fireEvent.click(within(foot).getByRole('button', { name: 'Preview' }));
    expect(open).toHaveBeenCalledWith('/site/abc/preview', 'livesites-preview-abc');
    open.mockRestore();
  });

  it('keeps Preview alone for anyone who cannot edit', () => {
    ctx.canEdit = false;
    render(<SitePagesSheet />);
    expect(screen.queryByRole('button', { name: 'Add Page' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Preview' })).toBeTruthy();
  });
});
