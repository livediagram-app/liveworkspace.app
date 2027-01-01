import { describe, expect, it } from 'vitest';
import { siteJsonLd, siteMetadata } from './site-facts';

const FACTS = {
  name: 'livetest',
  url: 'https://www.livetest.app',
  title: 'livetest: tests',
  description: 'Tests for everyone.',
  repo: 'https://github.com/example/livetest',
  logo: 'https://www.livetest.app/livetest-icon-512.png',
};

describe('a site’s facts', () => {
  it('gives every page the product’s title and card, and lets it be indexed', () => {
    const metadata = siteMetadata(FACTS);
    expect(metadata.metadataBase.href).toBe('https://www.livetest.app/');
    for (const words of [metadata, metadata.openGraph, metadata.twitter])
      expect([words.title, words.description]).toEqual([FACTS.title, FACTS.description]);
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  it('names one organisation the site and the app both point back to', () => {
    const [org, site, app] = siteJsonLd(FACTS)['@graph'];
    expect(org).toMatchObject({
      '@id': `${FACTS.url}/#org`,
      logo: FACTS.logo,
      sameAs: [FACTS.repo],
    });
    for (const node of [site, app])
      expect(node).toMatchObject({ publisher: { '@id': org!['@id'] }, name: 'livetest' });
    expect(app).toMatchObject({ sameAs: [FACTS.repo], offers: { price: '0' } });
  });

  it('lists the same facts whichever way round the app’s links go', () => {
    const last = siteJsonLd(FACTS, { repoLast: true });
    expect(last).toEqual(siteJsonLd(FACTS));
    expect(Object.keys(last['@graph'][2]!).slice(-3)).toEqual(['publisher', 'sameAs', 'offers']);
  });
});
