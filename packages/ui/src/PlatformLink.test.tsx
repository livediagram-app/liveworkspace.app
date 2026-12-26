// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { SiteFooter } from './SiteFooter';

// The footer's liveworkspace links open this environment's site (liveworkspace/docs/specs/010-site/site-switcher.md).
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const hrefs = () =>
  ['Terms of Use', 'Privacy Policy', 'Status', 'liveworkspace'].map((name) =>
    screen.getByRole('link', { name }).getAttribute('href'),
  );
const from = (origin: string) => [
  `${origin}/terms`,
  `${origin}/privacy`,
  `${origin}/status`,
  origin,
];
const footer = () =>
  render(<SiteFooter app="livediagram" tagline="Draw together" newLabel="New Diagram" />);

describe('the footer’s liveworkspace links', () => {
  it('go to the live site from an app’s own address', () => {
    footer();
    expect(hrefs()).toEqual(from(PLATFORM_SITE.url));
  });

  it('go to staging’s from a staging app', () => {
    const real = window.location;
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...real,
      host: 'staging.livediagram.app',
    } as Location);
    footer();
    expect(hrefs()).toEqual(from('https://staging.liveworkspace.app'));
  });
});
