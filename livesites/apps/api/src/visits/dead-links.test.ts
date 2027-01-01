import { describe, expect, it, vi } from 'vitest';
import { bakerySite } from '@livesites/site-build/testing';
import type { Site } from '@livesites/design/site';
import { sqliteD1 } from '../test-sqlite-d1';
import { ensurePublishSchema } from '../publish/publish-schema';
import { deadLinks, goneWhy, LINKS_EVERY_MS, LINKS_MAX, outsideLinks } from './dead-links';

const siteWith = (urls: string[]): Site => {
  const site = bakerySite();
  const section = site.sections[0]!;
  section.root = {
    ...section.root,
    children: urls.map((url, i) => ({
      id: `l${i}`,
      type: 'link' as const,
      props: { text: 'x', link: { kind: 'url' as const, url } },
    })),
  } as typeof section.root;
  site.sections = [section];
  return site;
};
const found = async () => ['93.184.216.34'];

describe('the links asked for', () => {
  it("are the site's https ones to other websites, once each and capped", () => {
    expect(
      outsideLinks(
        siteWith([
          'https://a.example/x',
          'https://a.example/x',
          'http://b.example/',
          'mailto:a@b.c',
          'https://instagram.com',
        ]),
      ),
    ).toEqual(['https://a.example/x']);
    expect(
      outsideLinks(siteWith(Array.from({ length: 90 }, (_, i) => `https://a.example/${i}`))),
    ).toHaveLength(LINKS_MAX);
  });
});

describe('whether one is gone', () => {
  const answering = (status: number) => async () => new Response('hello there', { status });
  it('only when it surely is', async () => {
    expect(await goneWhy('https://a.example/', found, answering(404))).toBe('not_found');
    expect(await goneWhy('https://a.example/', found, answering(410))).toBe('not_found');
    for (const status of [200, 403, 429, 500, 503])
      expect(await goneWhy('https://a.example/', found, answering(status))).toBeNull();
    expect(await goneWhy('https://a.example/', async () => [], answering(200))).toBe('no_site');
    // The resolver failing says nothing about the website.
    expect(await goneWhy('https://a.example/', async () => null, answering(200))).toBeNull();
    expect(
      await goneWhy('https://a.example/', found, async () => {
        throw new Error('reset');
      }),
    ).toBeNull();
  });
  it('never by reaching a private address', async () => {
    const fetched = vi.fn(answering(404));
    expect(await goneWhy('https://10.0.0.1/', found, fetched)).toBeNull();
    expect(await goneWhy('https://a.example/', async () => ['127.0.0.1'], fetched)).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe('asking', () => {
  it('is once a day, and again for a link added since', async () => {
    const { env } = sqliteD1({});
    const db = (env as unknown as { SITE_DB: D1Database }).SITE_DB;
    await ensurePublishSchema(db);
    const ask = vi.fn(async (url: string) =>
      url.includes('gone') ? ('not_found' as const) : null,
    );
    const one = siteWith(['https://gone.example/', 'https://ok.example/']);
    const first = await deadLinks(db, one, { now: 1000, ask });
    expect(first).toEqual({
      links: [{ url: 'https://gone.example/', why: 'not_found' }],
      checkedAt: 1000,
    });
    expect(await deadLinks(db, one, { now: 2000, ask })).toEqual(first);
    expect(ask).toHaveBeenCalledTimes(2);
    // Over the person's rate: what is known, and nothing asked.
    const two = siteWith(['https://gone.example/', 'https://new.example/']);
    await deadLinks(db, two, { now: 3000, ask, mayAsk: async () => false });
    expect(ask).toHaveBeenCalledTimes(2);
    await deadLinks(db, two, { now: 3000, ask });
    expect(ask).toHaveBeenLastCalledWith('https://new.example/');
    await deadLinks(db, two, { now: 1000 + LINKS_EVERY_MS, ask });
    expect(ask).toHaveBeenCalledTimes(4);
    expect(await deadLinks(db, siteWith([]), { now: 1, ask })).toEqual({
      links: [],
      checkedAt: null,
    });
  });
});
