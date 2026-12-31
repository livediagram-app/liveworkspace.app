// @vitest-environment jsdom
// One of our own files on a published page, as its script runs there (docs/specs/030-site/video-and-embeds.md "What the
// page carries of a file"): gone the next time the page is loaded in every layout, never for an app or a network that
// doesn't answer, and as it was while it is shared.
import { Script } from 'node:vm';
import { buildSite } from '@livesites/site-build';
import { bakeryInput, bakerySite } from '@livesites/site-build/testing';
import { renderSitePage, type NodeProps, type SiteNode } from '@livesites/design/site';
import { buildSection } from '@livesites/templates/site';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GONE = "This isn't available any more";
const PLANNER = 'https://www.liveplanner.app';
const file = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'p1',
  code: 'SITECODE',
  name: 'Zebra Merger',
} as const;
const LAYOUTS = ['wide', 'beside', 'window', 'panel', 'tabs', 'cover', 'shelf', 'column'];

type Seen = (entries: { isIntersecting: boolean; target: Element }[]) => void;
let near: (() => void)[] = [];
let abort: AbortController;
let fetched: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  near = [];
  abort = new AbortController();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      private seen: Seen;
      constructor(seen: Seen) {
        this.seen = seen;
      }
      observe(target: Element) {
        near.push(() => this.seen([{ isIntersecting: true, target }]));
      }
      unobserve() {}
    },
  );
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  // Each page's own listener on the window goes with it.
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation(((t: string, f: never) =>
    add(t, f, { signal: abort.signal })) as never);
});
afterEach(() => {
  abort.abort();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  delete document.documentElement.dataset.media;
});

const fill = (n: SiteNode, embed: NodeProps['embed']): SiteNode => ({
  ...n,
  ...(n.type === 'image' && n.props.media === 'embed' ? { props: { ...n.props, embed } } : {}),
  ...(n.children ? { children: n.children.map((c) => fill(c, embed)) } : {}),
});

/** The published page, loaded: `/_file/` answers as `answer` does. `free`: in the free address's sandbox. */
async function load(
  layout: string,
  over: Partial<Extract<NodeProps['embed'], { kind: 'file' }>>,
  answer: () => Promise<Response>,
  free = false,
) {
  const site = bakerySite();
  const section = buildSection(`embed.${layout}`);
  site.sections.push({
    ...section,
    pageId: site.pages[0]!.id,
    root: fill(section.root, { ...file, ...over }),
  });
  const { files } = await buildSite(
    bakeryInput(
      {
        render: (s, id, extras) => renderSitePage(s, id, extras),
        media: {
          fileHref: (app, code) => ({
            frame: `https://www.${app}.app/embed?s=${code}`,
            open: `https://www.${app}.app/project/shared?s=${code}`,
          }),
        },
      },
      site,
    ),
  );
  const html = files.find((f) => f.path === 'index.html')!.body;
  const script = files.find((f) => f.path.startsWith('_assets/media.'))!.body;
  document.body.innerHTML = /<body[^>]*>([\s\S]*)<\/body>/.exec(html)![1]!;
  fetched = vi.fn(answer);
  vi.stubGlobal('fetch', fetched);
  (new Script(`(self)=>{${script}}`).runInThisContext() as (self: { origin: string }) => void)({
    origin: free ? 'null' : 'https://bakery.example',
  });
  return {
    embeds: () => [...document.querySelectorAll('.ls-emb')],
    text: () => document.body.textContent,
  };
}
const come = async () => {
  for (const n of near) n();
  await vi.advanceTimersByTimeAsync(0);
};
const say = (type: string, frame = document.querySelector('iframe')!) =>
  window.dispatchEvent(
    new MessageEvent('message', { data: { type }, origin: PLANNER, source: frame.contentWindow }),
  );
const shared = async () => Response.json({ name: 'Zebra Merger' });
const gone = async () => Response.json({ gone: true });

describe('a file that stopped being shared', () => {
  const settings = (['press', 'near'] as const).flatMap((loads) =>
    [undefined, true as const].map((large) => ({ load: loads, large })),
  );
  it.each(LAYOUTS)('%s says so with no press and no publish', async (layout) => {
    for (const free of [false, true])
      for (const set of settings) {
        near = [];
        const { embeds, text } = await load(layout, { ...set, title: 'Our Plan' }, gone, free);
        await come();
        expect(embeds().length).toBeGreaterThan(0);
        for (const e of embeds()) {
          expect(e.textContent).toBe(`${GONE}What was here has been moved or is no longer shared.`);
          expect(e.querySelector('img, iframe, a')).toBeNull();
          expect(e.hasAttribute('data-soon')).toBe(false);
        }
        expect(text()).not.toMatch(/Our Plan|liveplanner/);
        // Nor does a button beside it lead anywhere.
        expect(document.body.innerHTML).not.toMatch(/href="[^"]*SITECODE/);
      }
  });

  it('is told once, though the app’s own frame says it too', async () => {
    let told = 0;
    const { embeds } = await load('wide', {}, () => (told++ ? gone() : shared()));
    await come();
    say('liveworkspace:embed-gone');
    await come();
    expect(embeds()[0]!.querySelectorAll('.ls-md-gone')).toHaveLength(1);
    expect(document.querySelector('iframe')).toBeNull();
  });
});

describe('a file still shared', () => {
  it('is asked about once each, only as the visitor nears', async () => {
    const { embeds } = await load('shelf', {}, shared);
    expect(fetched).not.toHaveBeenCalled();
    await come();
    expect(fetched.mock.calls).toEqual(embeds().map(() => ['/_file/SITECODE']));
    expect(embeds()[0]!.querySelector('b')!.textContent).toBe('Zebra Merger');
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('names its frame and its window, and keeps a title its owner typed', async () => {
    await load('wide', {}, shared);
    await come();
    expect(document.querySelector('iframe')!.title).toBe('Zebra Merger');
    near = [];
    const { text } = await load('wide', { title: 'Our Plan' }, shared);
    await come();
    expect(document.querySelector('iframe')!.title).toBe('Our Plan');
    expect(text()).not.toContain('Zebra');
  });

  it('shows once its app says it has opened, not at a frame’s load', async () => {
    const { embeds } = await load('wide', {}, shared);
    await come();
    const box = embeds()[0]!.querySelector<HTMLElement>('.ls-emb-box')!;
    document.querySelector('iframe')!.dispatchEvent(new Event('load'));
    expect(box.dataset.on).toBeUndefined();
    say('liveworkspace:embed-ready');
    expect(box.dataset.on).toBe('');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(box.dataset.on).toBe('');
  });
});

describe('an app that doesn’t answer', () => {
  it.each<[string, () => Promise<Response>]>([
    ['erroring', async () => Response.json({ error: 'unavailable' }, { status: 503 })],
    ['answering a page', async () => new Response('<html>')],
    ['offline', async () => Promise.reject(new TypeError('Failed to fetch'))],
    ['slow', () => new Promise(() => {})],
  ])('%s: is never said to have gone, and keeps its cover and its link', async (_, answer) => {
    for (const layout of LAYOUTS) {
      near = [];
      const { embeds, text } = await load(layout, { bar: false }, answer);
      await come();
      document.querySelector('iframe')?.dispatchEvent(new Event('load'));
      await vi.advanceTimersByTimeAsync(10_000);
      expect(text(), layout).not.toContain(GONE);
      const [e] = embeds();
      // The cover shows: nothing over it, and a press opens the file's own page.
      expect(e!.hasAttribute('data-soon')).toBe(false);
      expect(e!.querySelector('[data-on]')).toBeNull();
      const cover = e!.querySelector<HTMLAnchorElement>('.ls-emb-go')!;
      expect(cover.href).toBe(`${PLANNER}/project/shared?s=SITECODE`);
      if (document.querySelector('iframe')) expect(cover.target).toBe('_blank');
    }
  });

  it('shows the file if it opens after all', async () => {
    const { embeds } = await load('wide', {}, shared);
    await come();
    await vi.advanceTimersByTimeAsync(10_000);
    say('liveworkspace:embed-ready');
    expect(embeds()[0]!.querySelector('[data-on]')).not.toBeNull();
  });
});
