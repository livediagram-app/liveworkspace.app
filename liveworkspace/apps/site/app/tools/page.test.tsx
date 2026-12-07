// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// liveworkspace/docs/specs/010-site/site.md "Extension and CLI": the extension and the CLI on one page, reached from
// the footer only for now.
vi.mock('next/navigation', () => ({ usePathname: () => '/tools' }));

const { default: ToolsPage, metadata } = await import('./page');

beforeEach(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  })),
);
afterEach(() => vi.unstubAllGlobals());

describe('/tools', () => {
  it('shows the extension and the CLI, with install, guides, and the footer link', () => {
    const { container } = render(<ToolsPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Your work, one step from wherever you are' }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Every app, beside every tab' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Share with a right-click' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Every app, from your terminal' })).toBeTruthy();
    // Until the store listing is published, Add to Chrome goes to the help article.
    expect(screen.getByRole('link', { name: 'Add to Chrome' }).getAttribute('href')).toBe(
      'https://www.liveworkspace.app/help/supported-devices/browser-extension/',
    );
    expect(screen.getByRole('link', { name: 'Read the CLI Guide' }).getAttribute('href')).toBe(
      '/help/developers/cli/',
    );
    expect(screen.getAllByText('npm install -g liveworkspace').length).toBeGreaterThan(0);
    expect(screen.getByRole('figure', { name: /extension’s popup/ })).toBeTruthy();
    const footer = container.querySelector('footer')!;
    expect(
      within(footer).getByRole('link', { name: 'Extension and CLI' }).getAttribute('href'),
    ).toBe('/tools');
  });

  it('speaks for itself when shared', () => {
    expect(metadata.title).toBe('Extension and CLI · liveworkspace');
    expect(metadata.alternates?.canonical).toBe('/tools');
    expect((metadata.description ?? '').length).toBeLessThanOrEqual(160);
  });
});
