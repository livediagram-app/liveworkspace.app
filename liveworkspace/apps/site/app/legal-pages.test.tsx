// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { APP_SITES, PLATFORM_SITE } from '@liveworkspace/sites';
import { afterEach, describe, expect, it, vi } from 'vitest';

// /privacy and /terms as they ship, with Pro on and off (liveworkspace/docs/specs/010-site/site.md "Privacy and
// terms"): every link within a page, and from one to the other, lands on something, the Covers list names every app,
// and each app has its own part. Whether the words are true is a person's to check; what makes them look is
// .github/scripts/legal-review-guard.mjs.

async function pages(pro: boolean) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_PRO_ENABLED', pro ? 'true' : 'false');
  const [{ default: Privacy }, { default: Terms }] = await Promise.all([
    import('./privacy/page'),
    import('./terms/page'),
  ]);
  const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
  return {
    '/privacy': parse(renderToStaticMarkup(<Privacy />)),
    '/terms': parse(renderToStaticMarkup(<Terms />)),
  };
}

afterEach(() => vi.unstubAllEnvs());

describe.each([true, false])('the legal pages with Pro %s', (pro) => {
  it('every link to a part of either page has its target', async () => {
    const docs = await pages(pro);
    let checked = 0;
    for (const [path, doc] of Object.entries(docs)) {
      for (const link of doc.querySelectorAll('main a[href*="#"]')) {
        const [to, id] = link.getAttribute('href')!.split('#') as [string, string];
        const target = docs[(to || path) as keyof typeof docs];
        if (!target) continue;
        expect(target.getElementById(id), `${path} links to ${to}#${id}`).not.toBeNull();
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(60);
  });

  it('no two parts share an id', async () => {
    for (const doc of Object.values(await pages(pro))) {
      const ids = [...doc.querySelectorAll('main [id]')].map((el) => el.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    }
  });

  it('both cover liveworkspace.app and every app, and the policy has a part for each', async () => {
    const docs = await pages(pro);
    for (const doc of Object.values(docs)) {
      const covers = [...doc.querySelectorAll('main span')].find(
        (el) => el.textContent === 'Covers',
      )!.parentElement!;
      for (const site of [PLATFORM_SITE, ...APP_SITES])
        expect(covers.textContent).toContain(site.id);
    }
    for (const site of APP_SITES)
      expect(docs['/privacy'].getElementById(site.name), site.name).not.toBeNull();
  });

  it('says what Pro costs and gives Stripe only while Pro is sold', async () => {
    const docs = await pages(pro);
    expect(!!docs['/terms'].getElementById('paid-plans')).toBe(pro);
    expect(!!docs['/privacy'].getElementById('paying-for-pro')).toBe(pro);
  });

  // livesites/docs/specs/040-publishing: abuse.md "What its owner is emailed" and "Takedown", publishing.md
  // "Unpublish", site-dashboard.md "What is kept".
  it('says what becomes of a published site that is held, taken down or left offline', async () => {
    const docs = await pages(pro);
    const said = (path: keyof typeof docs) =>
      (docs[path].querySelector('main')?.textContent ?? '').replace(/\s+/g, ' ');
    const privacy = said('/privacy');
    for (const words of [
      'We email its owner when we do',
      'a domain you connected is disconnected from it',
      'deleted once it has been offline for 30 days',
      'Totals more than 400 days old are deleted each day',
      'and delete them within a day after that',
    ])
      expect(privacy).toContain(words);
    for (const gone of ['the next time a site is reported', 'deleted as new visits are counted'])
      expect(privacy).not.toContain(gone);
    const terms = said('/terms');
    for (const words of [
      'We email the site’s owner about a hold, a takedown and the outcome',
      'a domain you connected is disconnected from it',
      'Its published versions are deleted after those 30 days',
    ])
      expect(terms).toContain(words);
  });
});
