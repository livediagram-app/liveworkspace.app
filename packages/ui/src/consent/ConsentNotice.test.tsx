// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { createSiteHeader } from '../site-header/SiteHeader';
import { SiteFooter } from '../SiteFooter';
import { ConsentNotice } from './ConsentNotice';
import { CookieChoiceControl } from './CookieChoiceControl';
import { CookieSettingsButton } from './CookieSettingsButton';

const root = document.documentElement;

function clearCookies() {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim();
    if (name) document.cookie = `${name}=;path=/;max-age=0`;
  }
}

beforeEach(() => {
  clearCookies();
  localStorage.clear();
  root.removeAttribute('data-lw-consent');
  root.removeAttribute('data-lw-consent-open');
  root.removeAttribute('data-lw-sheet-open');
  for (const el of document.querySelectorAll('[aria-modal], dialog')) el.remove();
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__lwFirstTouch;
});

describe('ConsentNotice', () => {
  it('asks, with Accept and Decline equally easy: the same style, side by side', () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<ConsentNotice />);
    const bar = screen.getByRole('region', { name: 'Cookie choice' });
    expect(bar.textContent).toMatch(/^May a cookie note which link brought you here\? Privacy/);
    expect(bar.getAttribute('aria-live')).toBe('polite');
    const accept = screen.getByRole('button', { name: 'Accept' });
    const decline = screen.getByRole('button', { name: 'Decline' });
    expect(accept.className).toBe(decline.className);
    expect(accept.parentElement).toBe(decline.parentElement);
    expect(screen.queryByRole('button', { name: 'Keep my choice' })).toBeNull();
    expect(accept.hasAttribute('aria-pressed')).toBe(false);
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toMatch(
      /\/privacy#cookies-and-local-storage$/,
    );
  });

  it('links the Privacy Policy of its own environment: staging’s from a staging app', () => {
    const href = () => screen.getByRole('link', { name: 'Privacy' }).getAttribute('href');
    root.setAttribute('data-lw-consent', 'ask');
    const { unmount } = render(<ConsentNotice />);
    expect(href()).toBe(`${PLATFORM_SITE.url}/privacy#cookies-and-local-storage`);
    unmount();
    const real = window.location;
    const at = vi
      .spyOn(window, 'location', 'get')
      .mockReturnValue({ ...real, host: 'staging.livediagram.app' } as Location);
    render(<ConsentNotice />);
    expect(href()).toBe('https://staging.liveworkspace.app/privacy#cookies-and-local-storage');
    at.mockRestore();
  });

  it('Accept keeps the choice and writes the first touch the boot script holds', async () => {
    root.setAttribute('data-lw-consent', 'ask');
    const commit = vi.fn();
    (window as unknown as Record<string, unknown>).__lwFirstTouch = commit;
    render(<ConsentNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(document.cookie).toContain('lw_consent=1');
    expect(commit).toHaveBeenCalledTimes(1);
    expect(root.getAttribute('data-lw-consent')).toBe('granted');
  });

  it('Decline keeps nothing, and deletes a stamp and first touch kept before', () => {
    root.setAttribute('data-lw-consent', 'ask');
    const commit = vi.fn();
    (window as unknown as Record<string, unknown>).__lwFirstTouch = commit;
    document.cookie = 'lw_first_touch=d%3D1;path=/';
    localStorage.setItem('livediagram:v2:last-active-day', '2026-12-17');
    render(<ConsentNotice />);
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(document.cookie).toContain('lw_consent=0');
    expect(document.cookie).not.toContain('lw_first_touch');
    expect(localStorage.getItem('livediagram:v2:last-active-day')).toBeNull();
    expect(commit).not.toHaveBeenCalled();
    expect(root.getAttribute('data-lw-consent')).toBe('denied');
  });

  it('Cookie settings opens it again on the choice that stands, and Keep my choice goes back', async () => {
    root.setAttribute('data-lw-consent', 'granted');
    document.cookie = 'lw_consent=1;path=/';
    render(
      <>
        <ConsentNotice />
        <CookieSettingsButton className="link" />
      </>,
    );
    const settings = screen.getByRole('button', { name: 'Cookie settings' });
    settings.focus();
    fireEvent.click(settings);
    expect(root.getAttribute('data-lw-consent-open')).toBe('1');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Accept' }));
    expect((await screen.findByRole('region', { name: 'Cookie choice' })).textContent).toMatch(
      /^You allowed the cookie\. Privacy/,
    );
    expect(screen.getByRole('button', { name: 'Accept' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: 'Decline' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Keep my choice' }));
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
    expect(document.cookie).toContain('lw_consent=1');
    expect(document.activeElement).toBe(settings);
  });

  it('opened again after Decline, Accept changes the choice', async () => {
    root.setAttribute('data-lw-consent', 'denied');
    render(<ConsentNotice />);
    act(() => root.setAttribute('data-lw-consent-open', '1'));
    expect((await screen.findByRole('region', { name: 'Cookie choice' })).textContent).toMatch(
      /^You declined the cookie\. Privacy/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(document.cookie).toContain('lw_consent=1');
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
  });

  it('on a page without the boot script, reads the choice from the cookie', () => {
    document.cookie = 'lw_consent=0;path=/';
    render(<ConsentNotice />);
    expect(screen.getByRole('region', { name: 'Cookie choice' }).textContent).toMatch(
      /^You declined the cookie\. Privacy/,
    );
  });

  it('where nothing is kept, says so and offers only Close', () => {
    root.setAttribute('data-lw-consent', 'off');
    root.setAttribute('data-lw-consent-open', '1');
    render(<ConsentNotice />);
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
    expect(document.cookie).not.toContain('lw_consent');
  });
  it('Escape closes it when Cookie settings opened it, keeping the choice', async () => {
    root.setAttribute('data-lw-consent', 'granted');
    document.cookie = 'lw_consent=1;path=/';
    render(<ConsentNotice />);
    act(() => root.setAttribute('data-lw-consent-open', '1'));
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Accept' }), { key: 'Escape' });
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
    expect(document.cookie).toContain('lw_consent=1');
  });

  it('Escape never chooses while it asks', () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<ConsentNotice />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Decline' }), { key: 'Escape' });
    expect(root.getAttribute('data-lw-consent')).toBe('ask');
    expect(document.cookie).not.toContain('lw_consent');
  });
});

// Never over an editor's sheet or any modal (the browser check, Work Tracker 1946): those live inside the editor
// root's stacking context, so the page-level card would draw over their foot. It steps aside and comes back.
describe('ConsentNotice beside sheets and dialogs', () => {
  // By its mark: a region with display none has no accessible name to find it by.
  const notice = () => document.querySelector<HTMLElement>('[data-lw-consent-notice]')!;

  it("steps aside while an editor's start sheet is up, and comes back when it goes", async () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<ConsentNotice placement="editor" />);
    expect(notice().style.display).toBe('');
    act(() => root.setAttribute('data-lw-sheet-open', ''));
    await waitFor(() => expect(notice().style.display).toBe('none'));
    expect(notice().hasAttribute('data-covered')).toBe(true);
    act(() => root.removeAttribute('data-lw-sheet-open'));
    await waitFor(() => expect(notice().style.display).toBe(''));
  });

  it('steps aside while a modal is open (aria-modal or an open <dialog>)', async () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<ConsentNotice placement="editor" />);
    const modal = document.createElement('div');
    modal.setAttribute('aria-modal', 'true');
    act(() => document.body.append(modal));
    await waitFor(() => expect(notice().style.display).toBe('none'));
    act(() => modal.remove());
    await waitFor(() => expect(notice().style.display).toBe(''));
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    act(() => document.body.append(dialog));
    await waitFor(() => expect(notice().style.display).toBe('none'));
  });

  it('is never hidden by a sheet already up when it is opened again', async () => {
    root.setAttribute('data-lw-consent', 'granted');
    root.setAttribute('data-lw-sheet-open', '');
    render(<ConsentNotice />);
    // Not showing (a choice stands): nothing is watched or hidden.
    expect(notice().style.display).toBe('');
    act(() => root.setAttribute('data-lw-consent-open', '1'));
    await waitFor(() => expect(notice().style.display).toBe('none'));
    act(() => root.removeAttribute('data-lw-sheet-open'));
    await waitFor(() => expect(notice().style.display).toBe(''));
  });
});

// Small and out of the way (owner, 2026-12-18: "tiny and at the bottom of the site", and "not obstructive"): a card
// fixed in the bottom-left corner, out of the page's flow, under every menu, popover, dialog and toast, hidden unless
// the page asks or Cookie settings opens it.
const theme = readFileSync(join(import.meta.dirname, '../../../tailwind-config/theme.css'), 'utf8');
const rung = (name: string) => Number(theme.match(new RegExp(`--z-${name}: (\\d+);`))?.[1]);
const classesOf = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/);

describe('ConsentNotice layout', () => {
  it('is fixed at the bottom-left, small, never at the top, hidden until asked', () => {
    render(<ConsentNotice />);
    const own = classesOf(screen.getByRole('region', { name: 'Cookie choice', hidden: true }));
    expect(own[0]).toBe('hidden');
    expect(own.filter((c) => c.endsWith(':flex'))).toEqual([
      '[html[data-lw-consent-open]:not(:has(:fullscreen))_&]:flex',
      '[html[data-lw-consent=ask]:not([data-lw-consent-quiet]):not(:has(:fullscreen))_&]:flex',
    ]);
    expect(own).toContain('fixed');
    expect(own).toEqual(expect.arrayContaining(['inset-x-3', 'sm:left-4', 'sm:right-auto']));
    expect(own).toContain('sm:w-[22.5rem]');
    expect(own.some((c) => /^(sm:)?bottom-\[calc\(/.test(c))).toBe(true);
    expect(own.some((c) => /(^|:)(top-|inset-0|inset-y-|h-screen|h-dvh)/.test(c))).toBe(false);
    // One line of small type beside the buttons: no taller than its text and 28px buttons.
    const text = screen.getByText(/^May a cookie/, { selector: 'p' });
    expect(classesOf(text)).toEqual(expect.arrayContaining(['text-[13px]', 'leading-[18px]']));
  });

  it('sits below every menu, popover, dialog and toast', () => {
    render(<ConsentNotice />);
    const own = classesOf(screen.getByRole('region', { name: 'Cookie choice', hidden: true }));
    expect(own).toContain('z-[var(--z-chrome)]');
    for (const above of ['overlay', 'canvas-modal', 'modal', 'popover', 'toast'])
      expect(rung('chrome')).toBeLessThan(rung(above));
  });

  it('enters gently, and not at all under reduced motion', () => {
    render(<ConsentNotice />);
    const own = classesOf(screen.getByRole('region', { name: 'Cookie choice', hidden: true }));
    expect(own).toEqual(expect.arrayContaining(['animate-toast-in', 'motion-reduce:animate-none']));
  });

  it("in an editor, is lifted clear of the tab bar, and on a phone of the corner's row too", () => {
    const { unmount } = render(<ConsentNotice />);
    const site = classesOf(screen.getByRole('region', { name: 'Cookie choice', hidden: true }));
    unmount();
    render(<ConsentNotice placement="editor" />);
    const editor = classesOf(screen.getByRole('region', { name: 'Cookie choice', hidden: true }));
    const lift = (classes: string[], prefix: string) =>
      Number(
        classes
          .find((c) => c.startsWith(`${prefix}bottom-[calc(`))
          ?.match(/calc\(([\d.]+)rem/)?.[1],
      );
    expect(lift(site, '')).toBe(0.75);
    expect(lift(site, 'sm:')).toBe(1);
    expect(lift(editor, 'sm:')).toBe(3.5);
    expect(lift(editor, '')).toBe(7);
    expect(lift(editor, '[@media(pointer:coarse)_and_(max-height:499px)]:')).toBe(7);
    for (const c of [...site, ...editor].filter((c) => c.includes('bottom-[calc(')))
      expect(c).toContain('env(safe-area-inset-bottom,0px)');
  });

  it('is drawn by the shared site header, first, outside the sticky bar', () => {
    const Stub = () => null;
    const SiteHeader = createSiteHeader({
      siteId: 'livediagram.app',
      SiteSwitcher: ({ children }) => <>{children}</>,
      Brand: () => <a href="/">brand</a>,
      ExplorerLink: Stub,
      StartBlankLink: Stub,
      ShareRail: Stub,
      SiteAccount: Stub,
    });
    const { container } = render(<SiteHeader />);
    const notice = container.querySelector('[data-lw-consent-notice]');
    expect(notice?.nextElementSibling).toBe(container.querySelector('header'));
  });

  it('is drawn in every public footer as Cookie settings, in the Legal column', () => {
    render(<SiteFooter app="livediagram" tagline="Diagrams." newLabel="New Canvas" />);
    const settings = screen.getByRole('button', { name: 'Cookie settings' });
    expect(settings.parentElement?.previousElementSibling?.textContent).toBe('Legal');
  });
});

describe('CookieChoiceControl (Settings › Privacy)', () => {
  it('shows the choice that stands and changes it in place', async () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<CookieChoiceControl />);
    const accept = screen.getByRole('button', { name: 'Accept' });
    const decline = screen.getByRole('button', { name: 'Decline' });
    expect(accept.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(accept);
    expect(document.cookie).toContain('lw_consent=1');
    expect(
      (await screen.findByRole('button', { name: 'Accept' })).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(decline);
    expect(document.cookie).toContain('lw_consent=0');
    expect(
      (await screen.findByRole('button', { name: 'Decline' })).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('says nothing is kept where the page is off', () => {
    root.setAttribute('data-lw-consent', 'off');
    render(<CookieChoiceControl />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Nothing is kept')).toBeTruthy();
  });
});
