// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { EXTENSION_STORE_URL } from '@liveworkspace/sites/extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension": the browser extension's own page, with
// its steps, features and install, ending on the other two ways in; the old /tools#cli goes on to /cli from here.
vi.mock('next/navigation', () => ({ usePathname: () => '/extension' }));

const { default: ExtensionPage, metadata } = await import('./page');

const replace = vi.fn();
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const at = (hash: string) => vi.stubGlobal('location', { hash, replace });

describe('/extension', () => {
  it('shows the extension alone: install, steps, features and the guide', () => {
    at('');
    const { container } = render(<ExtensionPage />);
    expect(container.querySelector('[data-platform-ramp] main')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Every app, beside every tab' }),
    ).toBeTruthy();
    expect(screen.getByText('Web Extension', { selector: 'p' })).toBeTruthy();
    // Add to Chrome goes to the Chrome Web Store listing, the one constant Settings and help share.
    const installs = screen.getAllByRole('link', { name: 'Add to Chrome' });
    expect(installs).toHaveLength(2);
    for (const link of installs) expect(link.getAttribute('href')).toBe(EXTENSION_STORE_URL);
    for (const link of screen.getAllByRole('link', { name: 'Read the Guide' }))
      expect(link.getAttribute('href')).toBe('/help/supported-devices/browser-extension/');
    // Steps in words sit side by side on a wide screen.
    expect(container.querySelector('#start ol')!.className).toContain('lg:grid-cols-3');
    const steps = within(container.querySelector('#start ol')!).getAllByRole('listitem');
    expect(steps).toHaveLength(3);
    expect(steps[2]!.textContent).toContain('Press Alt L on any page');
    expect(screen.getByRole('heading', { name: 'Share with a right-click' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Calls beside your tabs' })).toBeTruthy();
    expect(screen.getByRole('figure', { name: /extension’s popup/ })).toBeTruthy();
    // Nothing of the CLI's here: it has its own page.
    expect(screen.queryByText('npm install -g liveworkspace')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('ends on the other two ways in, the CLI’s card answering the old #cli', () => {
    at('');
    const { container } = render(<ExtensionPage />);
    const more = container.querySelector('#more-ways-in') as HTMLElement;
    expect(
      within(more)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/ai', '/cli']);
    expect(container.querySelector('#cli a')?.getAttribute('href')).toBe('/cli');
  });

  it('sends the old /tools#cli, kept as #cli by the redirect, on to /cli', () => {
    at('#cli');
    render(<ExtensionPage />);
    expect(replace).toHaveBeenCalledWith('/cli');
  });

  it('speaks for itself when shared', () => {
    expect(metadata.title).toBe('Web Extension · liveworkspace');
    expect(metadata.alternates?.canonical).toBe('/extension');
    expect((metadata.description ?? '').length).toBeLessThanOrEqual(160);
  });
});
