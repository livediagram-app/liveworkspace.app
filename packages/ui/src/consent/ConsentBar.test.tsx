// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSiteHeader } from '../site-header/SiteHeader';
import { SiteFooter } from '../SiteFooter';
import { ConsentBar } from './ConsentBar';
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
});

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__lwFirstTouch;
});

describe('ConsentBar', () => {
  it('asks, with Accept and Decline equally easy: the same style, side by side', () => {
    root.setAttribute('data-lw-consent', 'ask');
    render(<ConsentBar />);
    const bar = screen.getByRole('region', { name: 'Cookie choice' });
    expect(bar.textContent).toMatch(/^May we keep a cookie/);
    const accept = screen.getByRole('button', { name: 'Accept' });
    const decline = screen.getByRole('button', { name: 'Decline' });
    expect(accept.className).toBe(decline.className);
    expect(accept.parentElement).toBe(decline.parentElement);
    expect(screen.queryByRole('button', { name: 'Keep my choice' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toMatch(
      /\/privacy#cookies-and-local-storage$/,
    );
  });

  it('Accept keeps the choice and writes the first touch the boot script holds', async () => {
    root.setAttribute('data-lw-consent', 'ask');
    const commit = vi.fn();
    (window as unknown as Record<string, unknown>).__lwFirstTouch = commit;
    render(<ConsentBar />);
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
    render(<ConsentBar />);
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
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <>
        <ConsentBar />
        <CookieSettingsButton className="link" />
      </>,
    );
    const settings = screen.getByRole('button', { name: 'Cookie settings' });
    settings.focus();
    fireEvent.click(settings);
    expect(root.getAttribute('data-lw-consent-open')).toBe('1');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Accept' }));
    expect((await screen.findByRole('region', { name: 'Cookie choice' })).textContent).toMatch(
      /^You accepted/,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Keep my choice' }));
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
    expect(document.cookie).toContain('lw_consent=1');
    expect(document.activeElement).toBe(settings);
  });

  it('opened again after Decline, Accept changes the choice', async () => {
    root.setAttribute('data-lw-consent', 'denied');
    render(<ConsentBar />);
    act(() => root.setAttribute('data-lw-consent-open', '1'));
    expect((await screen.findByRole('region', { name: 'Cookie choice' })).textContent).toMatch(
      /^You declined/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(document.cookie).toContain('lw_consent=1');
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
  });

  it('on a page without the boot script, reads the choice from the cookie', () => {
    document.cookie = 'lw_consent=0;path=/';
    render(<ConsentBar />);
    expect(screen.getByRole('region', { name: 'Cookie choice' }).textContent).toMatch(
      /^You declined/,
    );
  });

  it('where nothing is kept, says so and offers only Close', () => {
    root.setAttribute('data-lw-consent', 'off');
    root.setAttribute('data-lw-consent-open', '1');
    render(<ConsentBar />);
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(root.hasAttribute('data-lw-consent-open')).toBe(false);
    expect(document.cookie).not.toContain('lw_consent');
  });
});

// The bar never covers content (owner, 2026-12-18: "not obstructive"): it is a strip in the page's flow above the
// header, never positioned over the page, and hidden unless the page asks or Cookie settings opens it.
describe('ConsentBar layout', () => {
  it('sits in the flow: nothing fixed, absolute, sticky or stacked, hidden until asked', () => {
    render(<ConsentBar />);
    const bar = screen.getByRole('region', { name: 'Cookie choice', hidden: true });
    const classes = [bar, ...bar.querySelectorAll('*')].flatMap((el) =>
      (el.getAttribute('class') ?? '').split(/\s+/),
    );
    for (const c of classes)
      expect(c).not.toMatch(/^(fixed|absolute|sticky|inset-|z-|top-|bottom-)/);
    const own = (bar.getAttribute('class') ?? '').split(/\s+/);
    expect(own[0]).toBe('hidden');
    expect(own.filter((c) => c.endsWith(':block'))).toEqual([
      '[html[data-lw-consent-open]:not(:has(:fullscreen))_&]:block',
      '[html[data-lw-consent=ask]:not([data-lw-consent-quiet]):not(:has(:fullscreen))_&]:block',
    ]);
  });

  it('comes before the sticky header, as its sibling, so the header never sits over it', () => {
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
    const bar = container.querySelector('[data-lw-consent-bar]');
    const header = container.querySelector('header');
    expect(bar?.nextElementSibling).toBe(header);
  });

  it('is drawn in every public footer as Cookie settings, in the Legal column', () => {
    render(<SiteFooter app="livediagram" tagline="Diagrams." newLabel="New Canvas" />);
    const settings = screen.getByRole('button', { name: 'Cookie settings' });
    expect(settings.parentElement?.previousElementSibling?.textContent).toBe('Legal');
  });

  it("lines up with the caller's container", () => {
    render(<ConsentBar frame="mx-auto max-w-7xl px-4 sm:px-6" />);
    const bar = screen.getByRole('region', { name: 'Cookie choice', hidden: true });
    expect(bar.firstElementChild?.className).toMatch(/^mx-auto max-w-7xl px-4 sm:px-6 /);
  });

  it("gives an editor's frame its measured height while it shows, and takes it back", () => {
    let report: (() => void) | null = null;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          report = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { unmount } = render(<ConsentBar />);
    const bar = screen.getByRole('region', { name: 'Cookie choice', hidden: true });
    Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 36 });
    act(() => report?.());
    expect(root.style.getPropertyValue('--lw-consent-h')).toBe('36px');
    unmount();
    expect(root.style.getPropertyValue('--lw-consent-h')).toBe('');
    vi.unstubAllGlobals();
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
