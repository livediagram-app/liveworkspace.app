// @vitest-environment jsdom
// The site map in the Pages sidebar (docs/specs/004-interface-design/site-editor.md "Pages sidebar"), for each role:
// an Editor's rows carry More and the keys that move pages; a Participant's and a Viewer's read and move round it.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { SiteMapList, routeLabel } from './SiteMapList';
import type { PageActions } from './usePageActions';

// The rows' pictures draw the page with the canvas's renderer; this stub site has no theme, so they draw nothing here.
const renderEditorPage = vi.hoisted(() =>
  vi.fn((_site: unknown, pageId: string, _reads?: unknown, _scheme?: 'light' | 'dark') => ({
    open: `<div data-page="${pageId}">`,
    shared: '',
    sections: [],
  })),
);
vi.mock('../site-render-cache', () => ({ renderEditorPage }));

const site = {
  settings: { name: 'Harbour' },
  pages: [
    { id: 'home', title: 'Home', route: '/' },
    { id: 'services', title: 'Services', route: '/services' },
    { id: 'repairs', title: 'Repairs', route: '/services/repairs' },
    { id: 'visit', title: 'Visit', route: '/visit', nav: false },
  ],
  sections: [
    { id: 'h', pageId: '@header', kind: 'header' },
    { id: 's1', pageId: 'services', kind: 'hero' },
    { id: 's2', pageId: 'services', kind: 'features' },
  ],
} as unknown as Site;

function actions(): PageActions {
  return {
    go: vi.fn(),
    showSection: vi.fn(),
    full: false,
    add: vi.fn(),
    rename: vi.fn(),
    setHome: vi.fn(),
    duplicate: vi.fn(),
    toggleNav: vi.fn(),
    move: vi.fn(),
    indent: vi.fn(),
    outdent: vi.fn(),
    drop: vi.fn(),
    remove: vi.fn(),
  };
}

beforeEach(() => resetSiteEditorForTests());
afterEach(cleanup);

describe('the site map', () => {
  it('draws Home first, a page inside another under it, its address, and a hidden page struck through', () => {
    render(<SiteMapList site={site} canEdit={false} actions={actions()} commit={() => {}} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows.map((r) => r.getAttribute('data-depth'))).toEqual(['0', '0', '1', '0']);
    expect(screen.getByRole('button', { name: /^Home, \/, home page$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Repairs, \/services\/repairs$/ })).toBeTruthy();
    // A nested page's row shows the same whole address its name gives.
    expect([...document.querySelectorAll('[data-row-route]')].map((e) => e.textContent)).toEqual([
      '/',
      '/services',
      '/services/repairs',
    ]);
    expect(
      screen.getByRole('button', { name: /^Visit, \/visit, hidden from the navigation/ }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Home/ }).getAttribute('aria-current')).toBe('page');
    // No number badges: the header lists the pages in the map's order.
    expect(document.querySelector('[data-row-nav]')).toBeNull();
    expect(document.querySelectorAll('[data-row-hidden]')).toHaveLength(1);
  });

  it('gives the current row’s address room to its title, where More stands in an Editor’s', () => {
    render(<SiteMapList site={site} canEdit actions={actions()} commit={() => {}} />);
    // Home is current: its More stays, so its address is not drawn behind it, taking room from a long title.
    expect([...document.querySelectorAll('[data-row-route]')].map((e) => e.textContent)).toEqual([
      '/services',
      '/services/repairs',
    ]);
    expect(screen.getByRole('button', { name: 'More for Home' })).toBeTruthy();
  });

  it('draws the top of each page as its row’s picture', () => {
    render(<SiteMapList site={site} canEdit actions={actions()} commit={() => {}} />);
    for (const id of ['home', 'services', 'repairs', 'visit'])
      expect(renderEditorPage).toHaveBeenCalledWith(site, id, undefined, 'light');
  });

  it('gives a Viewer and a Participant no More and no moves, only a way round it', () => {
    const a = actions();
    render(<SiteMapList site={site} canEdit={false} actions={a} commit={() => {}} />);
    expect(screen.queryByRole('button', { name: /^More for/ })).toBeNull();
    const services = screen.getByRole('button', { name: /^Services/ });
    fireEvent.keyDown(services, { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(services, { key: 'F2' });
    expect(a.move).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(services);
    expect(a.go).toHaveBeenCalledWith('services');
  });

  it('gives an Editor More, the keys that move a page, and F2 to rename', () => {
    const a = actions();
    render(<SiteMapList site={site} canEdit actions={a} commit={() => {}} />);
    const services = screen.getByRole('button', { name: /^Services/ });
    fireEvent.keyDown(services, { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(services, { key: 'ArrowRight', altKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: /^Repairs/ }), {
      key: 'ArrowLeft',
      altKey: true,
    });
    expect(a.move).toHaveBeenCalledWith('services', 1);
    expect(a.indent).toHaveBeenCalledWith('services');
    expect(a.outdent).toHaveBeenCalledWith('repairs');
    fireEvent.keyDown(services, { key: 'F2' });
    const field = screen.getByRole('textbox', { name: 'Rename Services' });
    fireEvent.change(field, { target: { value: 'What We Do' } });
    fireEvent.blur(field);
    expect(a.rename).toHaveBeenCalledWith('services', 'What We Do');
  });

  it("opens More with the page's verbs, leaving out those that cannot apply to Home where it stands", () => {
    const a = actions();
    render(<SiteMapList site={site} canEdit actions={a} commit={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'More for Home' }));
    const menu = screen.getByRole('menu');
    for (const name of ['Page Settings', 'Rename', 'Duplicate', 'Hide from Navigation', 'Delete'])
      expect(within(menu).getByText(name)).toBeTruthy();
    // Home has no page inside, is Home already, and is first with nothing above it or around it.
    for (const name of ['Add Page Inside', 'Set as Home Page', 'Move Up', 'Move Out'])
      expect(within(menu).queryByText(name)).toBeNull();
  });

  it('draws the rows’ pictures in the frames’ scheme', () => {
    setSiteEditor({ scheme: 'dark' });
    render(<SiteMapList site={site} canEdit={false} actions={actions()} commit={() => {}} />);
    expect(renderEditorPage.mock.calls.at(-1)?.[3]).toBe('dark');
  });

  it('starts the copy’s rename in its row once Duplicate makes it', () => {
    const a = actions();
    // The copy as the site has it once the commit lands: here the stub's Visit row stands for it.
    a.duplicate = vi.fn(() => 'visit');
    render(<SiteMapList site={site} canEdit actions={a} commit={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'More for Services' }));
    fireEvent.click(within(screen.getByRole('menu')).getByText('Duplicate'));
    expect(a.duplicate).toHaveBeenCalledWith('services');
    expect(screen.getByRole('textbox', { name: 'Rename Visit' })).toBeTruthy();
  });

  it("opens a page's settings in a popover at its More button, never in the list, and Escape closes it", () => {
    render(<SiteMapList site={site} canEdit actions={actions()} commit={() => {}} />);
    const more = screen.getByRole('button', { name: 'More for Visit' });
    fireEvent.click(more);
    fireEvent.click(within(screen.getByRole('menu')).getByText('Page Settings'));
    const popover = screen.getByRole('dialog', { name: 'Visit Settings' });
    expect(within(popover).getByRole('textbox', { name: 'Title' })).toBeTruthy();
    // Nothing opens inside the site map itself.
    expect(document.querySelector('[data-map] [data-page-settings]')).toBeNull();
    fireEvent.keyDown(popover, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Visit Settings' })).toBeNull();
  });

  it('starts Add Page Inside from a page, and adds it there', () => {
    const a = actions();
    render(<SiteMapList site={site} canEdit actions={a} commit={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'More for Services' }));
    fireEvent.click(within(screen.getByRole('menu')).getByText('Add Page Inside'));
    expect(siteEditorState().addingPage).toEqual({ parentId: 'services' });
  });

  it("lists a page's own sections under it, by kind, and a press selects one there", () => {
    const a = actions();
    render(<SiteMapList site={site} canEdit={false} actions={a} commit={() => {}} />);
    // Only a page with sections of its own has the chevron; the header is the site's, never listed.
    expect(screen.queryByRole('button', { name: 'Show Sections of Home' })).toBeNull();
    const show = screen.getByRole('button', { name: 'Show Sections of Services' });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(show);
    const list = screen.getByRole('list', { name: 'Sections of Services' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Hero', 'Features']);
    fireEvent.click(within(list).getByRole('button', { name: 'Features' }));
    expect(a.showSection).toHaveBeenCalledWith('services', 's2');
    fireEvent.click(screen.getByRole('button', { name: 'Hide Sections of Services' }));
    expect(screen.queryByRole('list', { name: 'Sections of Services' })).toBeNull();
  });

  it('opens and closes the sections with Right and Left on the row', () => {
    render(<SiteMapList site={site} canEdit actions={actions()} commit={() => {}} />);
    const services = screen.getByRole('button', { name: /^Services/ });
    fireEvent.keyDown(services, { key: 'ArrowRight' });
    expect(screen.getByRole('list', { name: 'Sections of Services' })).toBeTruthy();
    fireEvent.keyDown(services, { key: 'ArrowLeft' });
    expect(screen.queryByRole('list', { name: 'Sections of Services' })).toBeNull();
  });

  it("shows a page's whole address, a collection's entry as a star", () => {
    expect(['/', '/menu', '/services/repairs', '/journal/[slug]'].map(routeLabel)).toEqual([
      '/',
      '/menu',
      '/services/repairs',
      '/journal/*',
    ]);
  });
});
