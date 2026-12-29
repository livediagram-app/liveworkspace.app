// @vitest-environment jsdom
import { PUBLIC_REPO_URL } from '@liveworkspace/sites/security';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// liveworkspace/docs/specs/010-site/site.md "The header": Product and Support menus; Pricing only with Pro on; the
// row for the page you are on is marked current.
const state = vi.hoisted(() => ({ pro: true, path: '/pricing' }));
vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => state.pro }));
vi.mock('next/navigation', () => ({ usePathname: () => state.path }));

const { HeaderMenus, preloadHeaderMenus } = await import('./HeaderMenus');
const { headerMenuPages } = await import('./header-menu-pages');

// The open menu is a chunk of its own, fetched as a pointer or focus reaches a button: in by the press, as here.
beforeAll(async () => {
  await preloadHeaderMenus();
}, 60_000);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  state.pro = true;
  state.path = '/pricing';
});

const trigger = (name: string) =>
  host.querySelector<HTMLButtonElement>(`[data-header-menu="${name}"] button`)!;
const open = (name: string) => {
  act(() => trigger(name).click());
  return [...host.querySelectorAll(`[data-header-menu="${name}"] [role=menuitem]`)];
};

describe('HeaderMenus', () => {
  it('draws two closed menu buttons', () => {
    act(() => root.render(<HeaderMenus />));
    for (const name of ['Product', 'Support']) {
      expect(trigger(name).getAttribute('aria-haspopup')).toBe('menu');
      expect(trigger(name).getAttribute('aria-expanded')).toBe('false');
    }
    expect(host.querySelector('[role=menu]')).toBeNull();
  });

  it('marks each chevron for a crowded header, and drops it under 340px (Work Tracker 1786)', () => {
    act(() => root.render(<HeaderMenus />));
    for (const name of ['Product', 'Support']) {
      const chevron = trigger(name).querySelector('svg[data-chevron]');
      expect(chevron).toBeTruthy();
      expect(chevron!.getAttribute('class')!.split(' ')).toContain('max-[340px]:hidden');
    }
  });

  it('opens Product with Pricing among its pages, marking the current one', () => {
    act(() => root.render(<HeaderMenus />));
    const rows = open('Product');
    expect(trigger('Product').getAttribute('aria-expanded')).toBe('true');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/#apps',
      '/organisations',
      '/pricing',
      '/compare',
      '/community',
      '/blog',
    ]);
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
      null,
      null,
      'page',
      null,
      null,
      null,
    ]);
    expect(rows.map((row) => row.textContent).join()).toContain('Our AppsEvery app, free to use');
    expect(rows.map((row) => row.textContent).join()).toContain(
      'OrganisationsEvery team, run in one place',
    );
  });

  it('marks Organisations current on its own page', () => {
    state.path = '/organisations';
    act(() => root.render(<HeaderMenus />));
    expect(trigger('Product').className).toContain('text-slate-900 dark:text-white');
    const rows = open('Product');
    expect(rows[1]!.getAttribute('aria-current')).toBe('page');
  });

  it('leaves Pricing out with Pro off', () => {
    state.pro = false;
    act(() => root.render(<HeaderMenus />));
    expect(open('Product').map((row) => row.getAttribute('href'))).toEqual([
      '/#apps',
      '/organisations',
      '/compare',
      '/community',
      '/blog',
    ]);
  });

  it('marks Blog current on a guide, its last row', () => {
    state.path = '/blog/sprint-retrospective';
    act(() => root.render(<HeaderMenus />));
    expect(trigger('Product').className).toContain('text-slate-900 dark:text-white');
    const rows = open('Product');
    expect(rows.at(-1)!.getAttribute('aria-current')).toBe('page');
    expect(rows.at(-1)!.textContent).toBe('BlogGuides you can use today');
  });

  it('opens Support with Help, the three ways in, Status, Telemetry and the GitHub repository, current under a subpath', () => {
    state.path = '/help/livediagram';
    act(() => root.render(<HeaderMenus />));
    const rows = open('Support');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/help',
      '/ai',
      '/cli',
      '/extension',
      '/status',
      '/telemetry',
      PUBLIC_REPO_URL,
    ]);
    expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([
      'page',
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it.each([
    ['/ai', 'Build with AIConnect your AI to every app'],
    ['/cli', 'Build with CLIEvery app from your terminal'],
    ['/extension', 'Web ExtensionEvery app beside every tab'],
  ])('lists %s in Support, current on its own page alone', (path, text) => {
    state.path = path;
    act(() => root.render(<HeaderMenus />));
    expect(trigger('Support').className).toContain('text-slate-900 dark:text-white');
    const rows = open('Support');
    const row = rows.find((r) => r.getAttribute('href') === path)!;
    expect(row.textContent).toContain(text);
    expect(rows.filter((r) => r.getAttribute('aria-current') === 'page')).toEqual([row]);
  });

  it.each([true, false])('each button knows its menu’s pages without the rows (Pro %s)', (pro) => {
    // The buttons mark themselves on one of their pages from header-menu-pages.ts; the rows are the lazy surface's.
    state.pro = pro;
    act(() => root.render(<HeaderMenus />));
    for (const name of ['Product', 'Support'] as const) {
      const hrefs = open(name).map((row) => row.getAttribute('href')!);
      expect(hrefs.filter((href) => href.startsWith('/') && !href.includes('#'))).toEqual(
        headerMenuPages(name),
      );
      act(() => trigger(name).click());
    }
  });

  it('marks the button of the menu the page is in', () => {
    act(() => root.render(<HeaderMenus />));
    expect(trigger('Product').className).toContain('text-slate-900 dark:text-white');
    expect(trigger('Support').className).not.toContain('text-slate-900 dark:text-white');
  });

  it('closes when a row is chosen', () => {
    act(() => root.render(<HeaderMenus />));
    const first = open('Support')[0]!;
    first.addEventListener('click', (e) => e.preventDefault());
    act(() => (first as HTMLAnchorElement).click());
    expect(host.querySelector('[role=menu]')).toBeNull();
  });
});
