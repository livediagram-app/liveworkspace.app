// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension": the CLI's own page, with its steps,
// features and guide, ending on the other two ways in.
vi.mock('next/navigation', () => ({ usePathname: () => '/cli' }));

const { default: CliPage, metadata } = await import('./page');

beforeEach(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  })),
);
afterEach(() => vi.unstubAllGlobals());

describe('/cli', () => {
  it('shows the CLI alone: install, steps, features and the guide', () => {
    const { container } = render(<CliPage />);
    expect(container.querySelector('[data-platform-ramp] main')).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Every app, from your terminal' }),
    ).toBeTruthy();
    expect(screen.getByText('Build with CLI', { selector: 'p' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Get Started' }).getAttribute('href')).toBe('#start');
    expect(container.querySelector('#start')).toBeTruthy();
    for (const link of screen.getAllByRole('link', { name: 'Read the CLI Guide' }))
      expect(link.getAttribute('href')).toBe('/help/developers/cli/');
    // Steps with commands stack, so each command has the width to show whole.
    expect(container.querySelector('#start ol')!.className).toContain('max-w-4xl');
    const steps = within(container.querySelector('#start ol')!).getAllByRole('listitem');
    expect(steps.map((s) => s.querySelector('p')?.textContent)).toEqual([
      '1Install it',
      '2Sign in once, for every app',
      '3Read and change your work',
    ]);
    expect(screen.getAllByText('npm install -g liveworkspace').length).toBeGreaterThan(0);
    expect(screen.getAllByText('liveworkspace auth login').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Built for coding agents' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Scripts and pipelines' })).toBeTruthy();
    expect(screen.getByRole('figure', { name: /A terminal/ })).toBeTruthy();
    // Nothing of the extension's here: it has its own page.
    expect(screen.queryByRole('link', { name: 'Add to Chrome' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Share with a right-click' })).toBeNull();
  });

  it('ends on the other two ways in, never itself', () => {
    const { container } = render(<CliPage />);
    const more = container.querySelector('#more-ways-in')!;
    expect(
      within(more as HTMLElement)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/ai', '/extension']);
  });

  it('lists all three ways in, in the footer', () => {
    const { container } = render(<CliPage />);
    const footer = container.querySelector('footer')!;
    const names = within(footer)
      .getAllByRole('link')
      .map((a) => a.textContent);
    const at = names.indexOf('Build with AI');
    expect(names.slice(at, at + 3)).toEqual(['Build with AI', 'Build with CLI', 'Web Extension']);
    expect(within(footer).getByRole('link', { name: 'Build with CLI' }).getAttribute('href')).toBe(
      '/cli',
    );
    expect(within(footer).getByRole('link', { name: 'Web Extension' }).getAttribute('href')).toBe(
      '/extension',
    );
    expect(within(footer).queryByRole('link', { name: 'Extension and CLI' })).toBeNull();
  });

  it('speaks for itself when shared', () => {
    expect(metadata.title).toBe('Build with CLI · liveworkspace');
    expect(metadata.alternates?.canonical).toBe('/cli');
    expect((metadata.description ?? '').length).toBeLessThanOrEqual(160);
  });
});
