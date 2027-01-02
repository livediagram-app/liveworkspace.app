// Once a site's published files are deleted (docs/specs/040-publishing/publishing.md "Unpublish"), only a publish puts
// files under its published side again: not a rule's checks, and not a timed change's own pictures.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site, SiteNode } from '@livesites/design/site';
import { DOC } from '../../site-room/automations/test-automation-world';
import { RuleSite } from '../rule-publish';
import { pngHeader } from '../testing';
import { DAY, plainSite, timedWorld, type Outside } from './timed-world';

// Every file the site names from the web, answered in memory; `gone` ones can't be had.
const web = vi.hoisted(() => ({ gone: new Set<string>(), asked: [] as string[] }));
vi.mock('@liveworkspace/api-kit/public-fetch', async (original) => ({
  ...(await original<typeof import('@liveworkspace/api-kit/public-fetch')>()),
  fetchPublicBytes: async (url: string) => {
    web.asked.push(url);
    if (web.gone.has(url)) return { ok: false, reason: 'unreachable', url };
    if (url.endsWith('.vtt'))
      return { ok: true, bytes: new TextEncoder().encode(`WEBVTT\n\n${url}`) };
    if (url.endsWith('.mp4')) {
      const mp4 = new Uint8Array(64);
      mp4.set([0, 0, 0, 24, ...new TextEncoder().encode('ftypisom')]);
      mp4.set(new TextEncoder().encode(url).slice(0, 40), 20);
      return { ok: true, bytes: mp4 };
    }
    return { ok: true, bytes: pngHeader(url.includes('new') ? 640 : 900, 600) };
  },
}));

let outside: Outside;
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-01T10:00:00Z'), toFake: ['Date'] });
  outside = { author: 200, mail: [], fail: null };
  web.gone.clear();
  web.asked.length = 0;
  for (const level of ['info', 'debug', 'warn', 'error'] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const PICTURE = 'https://pics.test/a.png';

/** A site with a picture, a background video and a played video with captions, all from the web. */
function filmSite(): Site {
  const site = plainSite();
  const menu = site.sections.find((s) => s.id === 'menu1')!.root;
  menu.props = { ...menu.props, bgMedia: 'video', bgVideo: 'https://v.test/loop.mp4' };
  menu.children!.push(
    { id: 'shot', type: 'image', props: { src: PICTURE, alt: 'The shop' } } as SiteNode,
    {
      id: 'film',
      type: 'image',
      props: {
        media: 'video',
        video: {
          url: 'https://v.test/tour.mp4',
          title: 'The Tour',
          captions: 'https://v.test/tour.vtt',
        },
      },
    } as unknown as SiteNode,
  );
  return site;
}

type World = Awaited<ReturnType<typeof timedWorld>>;
const files = (s: World) =>
  [...s.objects.keys()].filter((k) => k.startsWith(`sites/${DOC}/`)).sort();
const media = (s: World) => files(s).filter((k) => k.startsWith(`sites/${DOC}/media/`));
const problems = (s: World) => new RuleSite(s.room.requireEnv(), DOC, null).problems();

/** Published, then unpublished long enough ago for its files to have been deleted. */
async function cleared(s: World) {
  await s.go();
  const kept = media(s);
  expect((await s.publish('POST', '/unpublish')).status).toBe(200);
  vi.setSystemTime(Date.now() + 30 * DAY);
  expect(await s.room.clearPublished(DOC)).toBe('cleared');
  expect(files(s)).toEqual([]);
  return kept;
}

describe('a site whose published files were deleted', () => {
  it('has a rule’s checks copy nothing back, and a publish after them is whole', async () => {
    const s = await timedWorld(outside, { site: filmSite });
    const kept = await cleared(s);
    // Picture, both videos and the captions.
    expect(kept).toHaveLength(4);
    web.asked.length = 0;
    expect(await problems(s)).toEqual([]);
    // Read and checked as ever, and nothing written.
    expect(web.asked).toContain(PICTURE);
    expect(files(s)).toEqual([]);
    await s.go();
    expect(media(s)).toEqual(kept);
  });

  it('has a rule’s checks still report a picture that can’t be fetched', async () => {
    const s = await timedWorld(outside, { site: filmSite });
    await cleared(s);
    web.gone.add(PICTURE);
    expect(JSON.stringify(await problems(s))).toContain('picture');
    expect(files(s)).toEqual([]);
  });

  it('copies no timed change’s picture back when it is saved, and a publish puts it up', async () => {
    const s = await timedWorld(outside, { site: filmSite });
    const kept = await cleared(s);
    await s.rule({
      name: 'New Front',
      trigger: { kind: 'on_date', on: '2027-01-20', at: '09:00' },
      steps: [
        {
          kind: 'change_part',
          section: 'menu1',
          node: 'shot',
          picture: { src: 'https://pics.test/new.png', alt: 'The new shop' },
        },
      ] as never,
    });
    await s.at(Date.now() + 2000);
    expect(files(s)).toEqual([]);
    await s.go();
    await s.at('2027-01-20T09:00:00Z');
    expect(await s.page('menu/index.html')).toContain('The new shop');
    expect(media(s)).toHaveLength(kept.length + 1);
  });

  it('is not one unpublished under 30 days: a rule’s checks keep what they fetch, as before', async () => {
    const s = await timedWorld(outside, { site: filmSite });
    await s.go();
    await s.publish('POST', '/unpublish');
    s.edit((site) => {
      const menu = site.sections.find((x) => x.id === 'menu1')!.root;
      menu.children!.find((c) => c.id === 'shot')!.props.src = 'https://pics.test/new.png';
    });
    const before = media(s).length;
    await problems(s);
    expect(media(s)).toHaveLength(before + 1);
  });
});
