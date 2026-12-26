// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { PrivacySection } from './privacy/PrivacySection';
import { Together } from './together/Together';

// liveworkspace/docs/specs/010-site/site-switcher.md: a page on staging links to staging's liveworkspace.app.
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const page = () =>
  render(
    <>
      <PrivacySection promises={[]} maker="an editor" />
      <Together app="livediagram.app" />
    </>,
  );
const platformHrefs = () =>
  screen
    .getAllByRole('link')
    .map((a) => a.getAttribute('href')!)
    .filter((href) => /liveworkspace\.app/.test(href) && !href.includes('/help'));

describe('a product page\u2019s links to liveworkspace.app', () => {
  it('open the live site from the live address, and staging\u2019s from staging', () => {
    page();
    const live = platformHrefs();
    expect(live).toContain(`${PLATFORM_SITE.url}/privacy`);
    expect(live).toContain(`${PLATFORM_SITE.url}/#together`);
    cleanup();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      host: 'staging.livediagram.app',
    });
    page();
    expect(platformHrefs()).toEqual(
      live.map((href) => href.replace(PLATFORM_SITE.url, 'https://staging.liveworkspace.app')),
    );
  });
});
