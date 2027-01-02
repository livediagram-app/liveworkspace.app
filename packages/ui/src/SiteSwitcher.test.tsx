// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { APP_SITES, appsByCategory, PLATFORM_SITE, SITES } from '@liveworkspace/sites';
import { FOURTEEN_APPS } from '@liveworkspace/sites/fourteen-apps-testing';
import { RAIL_HOVER_MS } from './rail-list';
import { isThisPage, SiteSwitcher } from './SiteSwitcher';

// The rows' order: the apps by category, then the account every app shares.
const ORDER = [...appsByCategory(APP_SITES).flatMap(({ apps }) => apps), PLATFORM_SITE];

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

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const open = (props: Partial<Parameters<typeof SiteSwitcher>[0]> = {}) => {
  render(
    <SiteSwitcher app="livediagram" current="livediagram.app" {...props}>
      <a href="/">logo</a>
    </SiteSwitcher>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Switch site' }));
};
const category = (name: string) => screen.getByRole('menuitemradio', { name: new RegExp(name) });
const shown = () =>
  screen
    .getAllByRole('menuitemradio')
    .filter((c) => c.getAttribute('aria-checked') === 'true')
    .map((c) => c.textContent);
// The apps on show, by name: the rest are in the markup, inert.
const apps = () =>
  [...document.querySelectorAll<HTMLElement>('[data-list-group]:not([inert]) a')].map(
    (a) => /live[a-z]+/.exec(a.textContent)?.[0],
  );
const focused = () => document.activeElement?.textContent ?? '';
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

describe("SiteSwitcher's categories", () => {
  it('opens on the category of the site it is on, and on Work from liveworkspace', () => {
    open({ current: 'livemanage.app' });
    expect(shown()).toEqual(['People']);
    expect(apps()).toEqual(['livehuddle', 'livemanage']);
    cleanup();
    open({ current: 'liveworkspace.app' });
    expect(shown()).toEqual(['Work']);
    expect(apps()).toEqual(['livediagram', 'liveplanner', 'livedesign']);
  });

  it('changes at once on a press and on focus', () => {
    open();
    fireEvent.click(category('Knowledge'));
    expect(apps()).toEqual(['livedocuments', 'liveknowledge', 'livesites']);
    fireEvent.focus(category('People'));
    expect(shown()).toEqual(['People']);
  });

  it('changes under a resting mouse, never one passing over or a finger', () => {
    open();
    vi.useFakeTimers();
    const row = (name: string) => category(name).closest('[data-rail-group]')!;
    fireEvent.pointerEnter(row('Knowledge'), { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(RAIL_HOVER_MS - 1));
    fireEvent.pointerLeave(row('Knowledge'));
    act(() => void vi.advanceTimersByTime(RAIL_HOVER_MS * 3));
    expect(shown()).toEqual(['Work']);
    fireEvent.pointerEnter(row('People'), { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(RAIL_HOVER_MS));
    expect(shown()).toEqual(['People']);
  });

  it('starts again on its own category the next time it opens', () => {
    open();
    fireEvent.click(category('People'));
    const chevron = screen.getByRole('button', { name: 'Switch site' });
    fireEvent.click(chevron);
    fireEvent.click(chevron);
    expect(shown()).toEqual(['Work']);
  });

  it('says what each app makes, and marks the one it is on', () => {
    open();
    for (const app of APP_SITES)
      expect(screen.getByRole('menuitem', { name: new RegExp(app.makes) })).toBeTruthy();
    const here = document.querySelector('[aria-current="page"]')!;
    expect(here.textContent).toContain('livediagram');
    expect(here.textContent).toContain('You’re here');
    expect(document.body.textContent.match(/You’re here/g)).toHaveLength(1);
  });

  it('draws the rail’s logos only once the card is wanted', () => {
    const view = render(
      <SiteSwitcher app="livediagram" current="livediagram.app">
        <a href="/">logo</a>
      </SiteSwitcher>,
    );
    const logos = () =>
      view.container.querySelectorAll('[data-rail-group] [aria-hidden] svg').length;
    const before = logos();
    fireEvent.pointerEnter(view.container.firstElementChild!);
    expect(logos() - before).toBe(APP_SITES.length);
  });

  it('holds fourteen apps, five to a category, and one app alone', () => {
    open({ sites: FOURTEEN_APPS });
    expect(apps()).toHaveLength(5);
    fireEvent.click(category('People'));
    expect(apps()).toHaveLength(4);
    cleanup();
    open({ sites: APP_SITES.filter((app) => app.name !== 'livehuddle') });
    fireEvent.click(category('People'));
    expect(apps()).toEqual(['livemanage']);
  });
});

describe('SiteSwitcher from the keyboard', () => {
  it('opens on the chosen category, and on liveworkspace with Up', async () => {
    open();
    await waitFor(() => expect(focused()).toBe('Work'));
    press('Escape');
    const chevron = screen.getByRole('button', { name: 'Switch site' });
    await waitFor(() => expect(document.activeElement).toBe(chevron));
    expect(chevron.getAttribute('aria-expanded')).toBe('false');
    fireEvent.keyDown(chevron, { key: 'ArrowUp' });
    await waitFor(() => expect(focused()).toContain('liveworkspace'));
  });

  it('moves in a column with Up and Down, and between them with Right and Left', async () => {
    open();
    await waitFor(() => expect(focused()).toBe('Work'));
    press('ArrowDown');
    expect(focused()).toBe('Knowledge');
    expect(shown()).toEqual(['Knowledge']);
    press('ArrowRight');
    expect(focused()).toContain('livedocuments');
    press('ArrowUp');
    expect(focused()).toContain('liveworkspace');
    press('ArrowUp');
    expect(focused()).toContain('livesites');
    press('Home');
    expect(focused()).toContain('livedocuments');
    press('End');
    expect(focused()).toContain('livesites');
    press('ArrowLeft');
    expect(focused()).toBe('Knowledge');
    press('End');
    expect(focused()).toBe('People');
    press('ArrowDown');
    expect(focused()).toContain('liveworkspace');
    press('ArrowLeft');
    expect(focused()).toBe('People');
    press('ArrowDown');
    press('ArrowDown');
    expect(focused()).toBe('Work');
  });

  it('goes to the focused category’s own apps, whichever the mouse is showing', async () => {
    open();
    await waitFor(() => expect(focused()).toBe('Work'));
    vi.useFakeTimers();
    fireEvent.pointerEnter(category('People').closest('[data-rail-group]')!, {
      pointerType: 'mouse',
    });
    act(() => void vi.advanceTimersByTime(RAIL_HOVER_MS));
    expect(shown()).toEqual(['People']);
    press('ArrowRight');
    expect(focused()).toContain('livediagram');
    expect(shown()).toEqual(['Work']);
  });

  it('leaves with Tab', async () => {
    open();
    await waitFor(() => expect(focused()).toBe('Work'));
    press('Tab');
    expect(screen.getByRole('button', { name: 'Switch site' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });
});

describe('SiteSwitcher on a phone', () => {
  const onPhone = () =>
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.startsWith('(max-width'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  it('puts liveworkspace on top, then tabs, then the chosen apps', async () => {
    onPhone();
    open();
    await waitFor(() => expect(document.querySelector('[data-tab]')).toBeTruthy());
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem')[0]!.textContent).toContain('liveworkspace');
    expect(document.querySelector('[data-rail-group]')).toBeNull();
    fireEvent.click(category('People'));
    expect(apps()).toEqual(['livehuddle', 'livemanage']);
  });

  it('moves along the tabs with Left and Right, and past them with Up and Down', async () => {
    onPhone();
    open();
    await waitFor(() => expect(document.querySelector('[data-tab]')).toBeTruthy());
    category('Work').focus();
    press('ArrowLeft');
    expect(focused()).toBe('People');
    press('ArrowRight');
    press('ArrowRight');
    expect(focused()).toBe('Knowledge');
    expect(shown()).toEqual(['Knowledge']);
    press('ArrowDown');
    expect(focused()).toContain('livedocuments');
    press('ArrowUp');
    expect(focused()).toBe('Knowledge');
    press('ArrowUp');
    expect(focused()).toContain('liveworkspace');
    press('ArrowUp');
    expect(focused()).toContain('livesites');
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

  it.each([['production'], ['staging'], [undefined]])(
    'built for %s, lists livesites too',
    async (environment) => {
      vi.stubEnv('NEXT_PUBLIC_DEPLOY_ENV', environment);
      vi.resetModules();
      const { SiteSwitcher: Built } = await import('./SiteSwitcher');
      const markup = renderToStaticMarkup(
        <Built app="livediagram" current="livediagram.app">
          <a href="/">logo</a>
        </Built>,
      );
      expect(markup).toContain('livesites.app');
      expect(markup).toContain('liveknowledge.app');
    },
  );
});
