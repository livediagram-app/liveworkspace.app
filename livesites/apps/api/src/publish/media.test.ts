// A publish's videos and embeds (docs/specs/030-site/video-and-embeds.md "At a publish"): only this site's own
// view-only link to the very file chosen reaches a page, and what has gone or refuses is said tidily.
import { defaultSiteTheme, type NodeProps, type Site } from '@livesites/design/site';
import { IndexError } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileHrefFrom } from '../site-media/lookup';
import { readMedia } from './media';

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const WEB = 'https://tablebell.example.com/book';
const file = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'plan-1',
  code: 'SITECODE',
  title: 'Launch Plan',
} as const;
const site = (...props: NodeProps[]): Site => ({
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 's',
      pageId: 'home',
      kind: 'embed',
      root: {
        id: 'r',
        type: 'section',
        props: {},
        children: props.map((p, i) => ({ id: `n${i}`, type: 'image' as const, props: p })),
      },
    },
  ],
});
const plan: NodeProps = { media: 'embed', embed: file };
const opens = (over: Record<string, unknown> = {}) => ({
  resolveShare: vi.fn(async () => ({
    item: { app: 'liveplanner', id: 'plan-1' },
    level: 'view',
    tabId: null,
    siteId: 'site-1',
    ...over,
  })) as never,
});
const answers = (status: number, headers: Record<string, string> = {}) => ({
  resolve: async () => ['93.184.216.34'],
  fetch: async () => new Response(status === 200 ? '{}' : null, { status, headers }),
});
const read = (s: Site, index: Parameters<typeof readMedia>[1]['index'], web = answers(200)) =>
  readMedia(s, {
    siteId: 'site-1',
    fileHref: fileHrefFrom('https://www.livesites.app'),
    index,
    web,
  });

beforeEach(() =>
  vi.stubGlobal(
    'HTMLRewriter',
    class {
      on() {
        return this;
      }
      transform(r: Response) {
        return r;
      }
    },
  ),
);
afterEach(() => vi.unstubAllGlobals());

describe('one of our own files at a publish', () => {
  it('goes ahead on this site’s own view-only link', async () => {
    const { state, problems } = await read(site(plan), opens());
    expect(problems).toEqual([]);
    expect(state.gone?.size).toBe(0);
  });

  it.each([
    ['an editing link', { level: 'edit' }],
    ['a participant’s link', { level: 'participate' }],
    ['an ordinary view link, which shows comments', { siteId: undefined }],
    ['another site’s link', { siteId: 'site-2' }],
    ['a link to another file', { item: { app: 'liveplanner', id: 'plan-2' } }],
    ['a link to another app’s file', { item: { app: 'livedesign', id: 'plan-1' } }],
  ])('stops on %s', async (_what, over) => {
    const { problems } = await read(site(plan), opens(over));
    expect(problems).toEqual([
      expect.objectContaining({
        code: 'embed_not_shared',
        blocking: true,
        route: '/',
        nodeId: 'n0',
        message: "The link to Launch Plan isn't one for this site. Choose the file again.",
      }),
    ]);
  });

  it('stops on a link that shows more than the tab chosen', async () => {
    const one: NodeProps = {
      media: 'embed',
      embed: { ...file, tab: { id: 'tab-1', name: 'Board' } },
    };
    expect((await read(site(one), opens())).problems).toHaveLength(1);
    expect((await read(site(one), opens({ tabId: 'tab-1' }))).problems).toEqual([]);
  });

  it('checks each file that names one code', async () => {
    const other: NodeProps = { media: 'embed', embed: { ...file, itemId: 'plan-9' } };
    expect((await read(site(plan, other), opens())).problems).toHaveLength(1);
  });

  it('is gone once deleted, archived, locked or no longer shared', async () => {
    for (const status of [401, 403, 404, 410]) {
      const index = {
        resolveShare: vi.fn(async () => {
          throw new IndexError(status, 'not_found');
        }) as never,
      };
      const { state, problems } = await read(site(plan), index);
      expect(problems, String(status)).toEqual([]);
      expect([...state.gone!], String(status)).toEqual(['file:liveplanner:SITECODE']);
    }
  });

  it('never publishes unchecked', async () => {
    expect((await read(site(plan), null)).problems[0]).toMatchObject({ blocking: true });
    const down = {
      resolveShare: vi.fn(async () => {
        throw new Error('network');
      }) as never,
    };
    expect((await read(site(plan), down)).problems[0]).toMatchObject({ blocking: true });
  });
});

describe('videos and websites at a publish', () => {
  it('are asked of their own sites, and nothing stops when they have gone', async () => {
    const s = site(
      { media: 'video', video: { url: YT, title: 'x' } },
      { media: 'embed', embed: { kind: 'web', url: WEB, title: 'x' } },
    );
    const gone = await read(s, null, answers(404));
    expect(gone.problems).toEqual([]);
    expect([...gone.state.gone!]).toEqual([YT]);
    const tab = await read(s, null, answers(401));
    expect([...tab.state.tabOnly!]).toEqual([YT]);
    const refuses = await read(s, null, answers(200, { 'x-frame-options': 'DENY' }));
    expect([...refuses.state.refuses!]).toEqual([WEB]);
  });
});
