// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_SITES, appsByCategory, PLATFORM_SITE } from '@liveworkspace/sites';

// The Explorer's header (liveworkspace/docs/specs/010-site/site.md "The Explorer", The header): in no app it carries
// the site header's Product and Support menus, from a chunk of their own; opened for an app, or on an app's own
// address, it carries neither (Work Tracker 1631).

const page = vi.hoisted(() => ({ app: null as string | null }));
const loads = vi.hoisted(() => ({ menus: 0 }));
vi.mock('@/lib/explorer/page-app', async (original) => ({
  ...(await original<typeof import('@/lib/explorer/page-app')>()),
  pageApp: () => page.app,
}));
// HeaderMenus reads the path.
vi.mock('next/navigation', () => ({ usePathname: () => '/explorer' }));
vi.mock('@/components/AccountControl', () => ({ AccountControl: () => null }));
vi.mock('@/components/explorer/AppAccountControl', () => ({ AppAccountControl: () => null }));
vi.mock('@/components/HeaderMenus', async (original) => {
  loads.menus += 1;
  return original();
});

// The header's code is in before the tests: its first import takes seconds, which on a busy machine outlasts a test's
// own limit, and the import again after `resetModules` takes a fraction of one. As on an app's address, so the header
// asks for no menus here; the first test is still the first to see them fetched.
beforeAll(async () => {
  page.app = 'livediagram';
  await Promise.all([import('./ExplorerHeader'), vi.importActual('@/components/HeaderMenus')]);
}, 60_000);
beforeEach(() => {
  page.app = null;
});
afterEach(cleanup);

const load = async () => (await import('./ExplorerHeader')).ExplorerHeader;

describe('ExplorerHeader', () => {
  it('shows the Product and Support menus in no app, fetched as the module loads', async () => {
    vi.resetModules();
    loads.menus = 0;
    const ExplorerHeader = await load();
    // On liveworkspace.app's own address the menus' chunk is asked for before the header draws.
    await vi.waitFor(() => expect(loads.menus).toBe(1));
    const { container } = render(<ExplorerHeader app={null} search={null} />);
    const product = await screen.findByRole('button', { name: 'Product' });
    expect(product.getAttribute('aria-haspopup')).toBe('menu');
    expect(screen.getByRole('button', { name: 'Support' })).toBeTruthy();
    // The search box keeps to its square up to `lg` beside them.
    expect(container.querySelector('header')!.hasAttribute('data-compact-search')).toBe(true);
    // The same menus as the site's header: a press opens Product's rows.
    fireEvent.click(product);
    const menu = await screen.findByRole('menu', { name: 'Product' });
    const rows = [...menu.querySelectorAll('[role=menuitem]')];
    expect(rows.map((row) => row.getAttribute('href'))).toContain('/compare');
  });

  it('is liveworkspace’s header whichever app the person came from: no app logo, its menus, the picker before the account', async () => {
    const ExplorerHeader = await load();
    render(
      <ExplorerHeader
        app="liveplanner"
        search={null}
        scope={<div role="group" aria-label="Which apps" />}
      />,
    );
    await screen.findByRole('banner');
    // One Explorer, on liveworkspace.app (owner, 2026-12-12): no second logo leading back to the app.
    expect(screen.queryByLabelText('Back to liveplanner')).toBeNull();
    expect(await screen.findByRole('button', { name: 'Product' })).toBeTruthy();
    const scope = screen.getByRole('group', { name: 'Which apps' });
    expect(scope.parentElement!.className).toContain('ml-auto');
  });

  // Every app's Explorer is this one, on liveworkspace.app, so a row to an app's Explorer only reloaded the page: each
  // row leads to that site's landing page instead, liveworkspace marked as the one you're on (Work Tracker 1866).
  it("leads each site's row in the logo's switcher to its landing page", async () => {
    const ExplorerHeader = await load();
    render(<ExplorerHeader app="liveplanner" search={null} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Switch site' }));
    const menu = await screen.findByRole('menu', { name: 'liveworkspace sites' });
    const rows = [...menu.querySelectorAll('[role=menuitem]')];
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(
      [...appsByCategory(APP_SITES).flatMap(({ apps }) => apps), PLATFORM_SITE].map(
        (site) => site.url,
      ),
    );
    for (const row of rows) expect(row.getAttribute('href')).not.toContain('/explorer');
    expect(menu.querySelector('[aria-current="page"]')!.getAttribute('href')).toBe(
      PLATFORM_SITE.url,
    );
  });

  it('fetches nothing for them on an app’s own address', async () => {
    vi.resetModules();
    loads.menus = 0;
    page.app = 'livediagram';
    const ExplorerHeader = await load();
    render(<ExplorerHeader app="livediagram" search={null} />);
    expect(await screen.findByLabelText('Back to livediagram')).toBeTruthy();
    expect(loads.menus).toBe(0);
    expect(screen.queryByRole('button', { name: 'Product' })).toBeNull();
  });
});
