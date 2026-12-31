// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { APP_SITES, PLATFORM_SITE, SITES } from '@liveworkspace/sites';
import { isThisPage, SiteSwitcher } from './SiteSwitcher';

// The rows' order: the apps, then the account every app shares.
const ORDER = [...APP_SITES, PLATFORM_SITE];

describe('SiteSwitcher', () => {
  const html = renderToStaticMarkup(
    <SiteSwitcher app="livediagram" current="livediagram.app">
      <a href="/">logo</a>
    </SiteSwitcher>,
  );

  it('keeps the logo, and adds a menu button for the sites', () => {
    expect(html).toContain('<a href="/">logo</a>');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-label="Switch site"');
  });

  it('lists each app, then liveworkspace.app, marking this one', () => {
    const hrefs = [...html.matchAll(/href="(https:[^"]+)"[^>]*role="menuitem"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(ORDER.map((site) => site.url));
    expect(hrefs.at(-1)).toBe('https://www.liveworkspace.app');
    expect(html).toMatch(/href="https:\/\/www\.livediagram\.app"[^>]*aria-current="page"/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('names each site without ".app"', () => {
    // "live" in the site's colour, then the rest of its name.
    for (const site of SITES)
      expect(html).toContain(`>live</span>${site.name.replace(/^live/, '')}</span>`);
    expect(html).not.toMatch(/>[a-z]+\.app<\/span>/);
  });
});

describe('SiteSwitcher in the browser', () => {
  it('names its menu "liveworkspace sites", not after its trigger', () => {
    render(
      <SiteSwitcher app="livediagram" current="livediagram.app">
        <a href="/">logo</a>
      </SiteSwitcher>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch site' }));
    expect(screen.getByRole('menu').getAttribute('aria-label')).toBe('liveworkspace sites');
  });
});

describe('SiteSwitcher preview pane', () => {
  const renderOpen = () => {
    render(
      <SiteSwitcher app="livediagram" current="livediagram.app">
        <a href="/">logo</a>
      </SiteSwitcher>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch site' }));
    return () => document.querySelector<HTMLElement>('[data-site-preview]');
  };

  it('starts on the current site, out of the tab order and the accessibility tree', () => {
    const pane = renderOpen();
    expect(pane()?.dataset.sitePreview).toBe('livediagram.app');
    expect(pane()?.getAttribute('aria-hidden')).toBe('true');
    expect(pane()?.tabIndex).toBe(-1);
    expect(pane()?.getAttribute('role')).toBeNull();
    expect(pane()?.textContent).toContain('Diagram and draw together');
    expect(pane()?.textContent).toContain('You’re here');
  });

  it('shows the site pointed at or focused, links where its row does, and returns on leaving', () => {
    const pane = renderOpen();
    const planner = screen.getByRole('menuitem', { name: /liveplanner/ });
    fireEvent.pointerEnter(planner);
    expect(pane()?.dataset.sitePreview).toBe('liveplanner.app');
    expect(pane()?.getAttribute('href')).toBe(planner.getAttribute('href'));
    expect(pane()?.textContent).toContain('Open liveplanner');
    fireEvent.focus(screen.getByRole('menuitem', { name: /liveworkspace/ }));
    expect(pane()?.dataset.sitePreview).toBe('liveworkspace.app');
    fireEvent.pointerLeave(pane()!.parentElement!.parentElement!);
    expect(pane()?.dataset.sitePreview).toBe('livediagram.app');
  });

  it("gives every row its site's pitch for a screen reader", () => {
    renderOpen();
    for (const site of SITES)
      expect(screen.getByRole('menuitem', { name: new RegExp(site.pitch) })).toBeTruthy();
  });
});

describe('SiteSwitcher account strip', () => {
  it('names liveworkspace for a phone, hidden from assistive technology, marking it when current', () => {
    render(
      <SiteSwitcher app="livediagram" current="liveworkspace.app">
        <a href="/">logo</a>
      </SiteSwitcher>,
    );
    const strip = document.querySelector<HTMLElement>('[data-account-strip]');
    expect(strip?.getAttribute('href')).toBe('https://www.liveworkspace.app');
    expect(strip?.getAttribute('aria-hidden')).toBe('true');
    expect(strip?.tabIndex).toBe(-1);
    expect(strip?.textContent).toContain('One account across every app');
    expect(strip?.textContent).toContain('here');
  });
});

// A row that leads to the page already open closes the card and goes nowhere, never reloading it (Work Tracker 1866).
describe('SiteSwitcher current row', () => {
  afterEach(cleanup);
  const dom = (globalThis as unknown as { jsdom: { reconfigure(settings: { url: string }): void } })
    .jsdom;

  it('reads the page already open, hash aside, and nothing else', () => {
    dom.reconfigure({ url: 'https://www.livediagram.app/?a=1#top' });
    expect(isThisPage('https://www.livediagram.app/?a=1')).toBe(true);
    expect(isThisPage('/?a=1#other')).toBe(true);
    expect(isThisPage('https://www.livediagram.app')).toBe(false);
    expect(isThisPage('https://www.livediagram.app/pricing?a=1')).toBe(false);
    expect(isThisPage('https://www.liveplanner.app/?a=1')).toBe(false);
  });

  const openOn = async (url: string, current: 'livediagram.app' | 'liveworkspace.app') => {
    dom.reconfigure({ url });
    render(
      <SiteSwitcher app="livediagram" current={current}>
        <a href="/">logo</a>
      </SiteSwitcher>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch site' }));
    return screen.findByRole('menu');
  };

  it('on its own home, the current row only closes the card', async () => {
    const menu = await openOn('https://www.livediagram.app/', 'livediagram.app');
    const here = menu.querySelector<HTMLElement>('[aria-current="page"]')!;
    expect(here.getAttribute('href')).toBe('https://www.livediagram.app');
    // fireEvent returns false when the click's default (the navigation) was cancelled.
    expect(fireEvent.click(here)).toBe(false);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Switch site' }).getAttribute('aria-expanded'),
      ).toBe('false'),
    );
    // The preview pane leads there too, and goes nowhere either.
    fireEvent.click(screen.getByRole('button', { name: 'Switch site' }));
    const pane = document.querySelector<HTMLElement>('[data-site-preview="livediagram.app"]')!;
    expect(fireEvent.click(pane)).toBe(false);
  });

  it('a modified click on it still opens it elsewhere', async () => {
    const menu = await openOn('https://www.livediagram.app/', 'livediagram.app');
    const here = menu.querySelector<HTMLElement>('[aria-current="page"]')!;
    expect(fireEvent.click(here, { metaKey: true })).toBe(true);
    cleanup();
    const again = await openOn('https://www.livediagram.app/', 'livediagram.app');
    expect(fireEvent.click(again.querySelector('[aria-current="page"]')!, { ctrlKey: true })).toBe(
      true,
    );
  });

  it("on the Explorer, every row follows its link to the site's landing page", async () => {
    const menu = await openOn(
      'https://www.liveworkspace.app/explorer/inbox?id=t1',
      'liveworkspace.app',
    );
    const rows = [...menu.querySelectorAll<HTMLElement>('[role=menuitem]')];
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(ORDER.map((site) => site.url));
    // The current site (liveworkspace) is marked, and its row leads to its home, not back to this page.
    expect(menu.querySelector('[aria-current="page"]')!.getAttribute('href')).toBe(
      'https://www.liveworkspace.app',
    );
    for (const row of rows) expect(fireEvent.click(row)).toBe(true);
  });
});

// liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Hidden in some places".
describe('the apps the switcher lists', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ['production', false],
    ['staging', false],
    [undefined, true],
  ])('built for %s, lists livesites: %s', async (environment, listed) => {
    vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', environment);
    vi.resetModules();
    const { SiteSwitcher: Built } = await import('./SiteSwitcher');
    const markup = renderToStaticMarkup(
      <Built app="livediagram" current="livediagram.app">
        <a href="/">logo</a>
      </Built>,
    );
    expect(markup.includes('livesites.app')).toBe(listed);
    expect(markup).toContain('liveknowledge.app');
  });
});
