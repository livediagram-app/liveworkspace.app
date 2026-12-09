import { describe, expect, it } from 'vitest';
import { APP_SITES } from './index';
import { madeWithHref, madeWithUrl } from './made-with';

describe('made with links', () => {
  it('tags the marketing site with the badge source, medium and the app as campaign', () => {
    expect(madeWithHref('https://www.livediagram.app', 'livediagram')).toBe(
      'https://www.livediagram.app/?utm_source=made-with&utm_medium=badge&utm_campaign=livediagram',
    );
  });

  it('keeps a path and replaces tags already there', () => {
    expect(madeWithHref('https://www.liveplanner.app/forms?utm_source=x', 'liveplanner')).toBe(
      'https://www.liveplanner.app/forms?utm_source=made-with&utm_medium=badge&utm_campaign=liveplanner',
    );
  });

  it('names every app by its own site and campaign', () => {
    for (const site of APP_SITES) {
      const url = new URL(madeWithUrl(site.id));
      expect(url.origin).toBe(new URL(site.url).origin);
      expect(url.searchParams.get('utm_campaign')).toBe(site.name);
    }
  });
});
