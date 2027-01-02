// A picture's video or embed (docs/specs/030-site/video-and-embeds.md "The model", "The states"): read defensively,
// drawn as a still under a link, with nothing asked of a provider in the page as it stands.
import { describe, expect, it } from 'vitest';
import { clock, clockSeconds, parseEmbed, parseVideo, withoutFileLinks } from './media';
import { parseSite, parseProps } from './parse';
import { defaultSiteTheme } from './presets';
import { renderSitePage } from './render-page';
import { sectionCss } from './render-css';
import { frameOriginsOf, type MediaState } from './render-media';
import type { NodeProps, Site, SiteNode, SiteSection } from './types';

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const film = { url: YT, title: 'Inside the Bakery', length: 252 };
const web = {
  kind: 'web',
  url: 'https://tablebell.example.com/book',
  title: 'Book a Table',
} as const;
const file = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'i1',
  code: 'SITECODE',
  title: 'Launch Plan',
} as const;
const state: MediaState = {
  fileHref: (app, code) => ({
    frame: `https://www.${app}.app/embed?s=${code}&readonly=1`,
    open: `https://www.${app}.app/project/shared?s=${code}`,
  }),
};

const picture = (props: NodeProps): SiteNode => ({ id: 'pic', type: 'image', props });
function site(props: NodeProps, over: Partial<SiteSection> = {}): Site {
  return {
    v: 1,
    settings: { name: 'Bakery' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [
      {
        id: 'one',
        pageId: 'home',
        kind: 'text',
        root: { id: 'root', type: 'section', props: {}, children: [picture(props)] },
        ...over,
      },
    ],
  };
}
const draw = (props: NodeProps, media: MediaState = state, editor = false) =>
  renderSitePage(site(props), 'home', { media, editor }).html;

describe('reading a video or embed', () => {
  it('keeps a good one and drops a bad one, leaving the picture', () => {
    const read = parseProps({ media: 'video', video: film, src: '/api/images/a', aspect: '16/9' });
    expect(read).toMatchObject({ media: 'video', video: film, src: '/api/images/a' });
    const bad = parseProps({ media: 'video', video: { url: 'https://evil.example/' }, art: 'sun' });
    expect(bad.video).toBeUndefined();
    expect(bad.art).toBe('sun');
    expect(parseProps({ media: 'map' }).media).toBeUndefined();
  });

  it('bounds every field', () => {
    expect(parseVideo({ url: YT, title: 'x'.repeat(900), start: -4, length: 1e9 })).toEqual({
      url: YT,
      title: 'x'.repeat(200),
      length: 86_400,
    });
    expect(parseVideo({ url: YT, captions: 'https://a.example.com/en.vtt' })).toEqual({ url: YT });
    expect(parseEmbed({ ...web, url: 'https://www.livesites.app/' })).toBeUndefined();
    expect(parseEmbed({ ...file, app: 'livehuddle' })).toBeUndefined();
    expect(parseEmbed({ ...file, code: '"><script>' })).toMatchObject({ code: '' });
    expect(parseProps({ mediaHeight: 9_000 }).mediaHeight).toBe(1600);
  });

  it('holds the same video at every size, and a height of its own at each', () => {
    const read = parseSite(
      {
        ...site({}),
        sections: [
          {
            ...site({}).sections[0],
            root: {
              id: 'root',
              type: 'section',
              props: {},
              children: [
                {
                  id: 'p',
                  type: 'image',
                  props: { media: 'embed', embed: web, mediaHeight: 700 },
                  overrides: { phone: { media: 'video', video: film, mediaHeight: 480 } },
                },
              ],
            },
          },
        ],
      },
      defaultSiteTheme(),
    )!;
    const node = read.sections[0]!.root.children![0]!;
    expect(node.overrides).toEqual({ phone: { mediaHeight: 480 } });
    const css = sectionCss(read.sections[0]!.root);
    expect(css).toContain('--ls-mh:700px');
    expect(css).toContain('--ls-mh:480px');
  });

  it('opens an older site unchanged', () => {
    const old = site({ src: '/api/images/a', alt: 'Bread', art: 'sun', aspect: '4/3' });
    expect(parseSite(structuredClone(old), defaultSiteTheme())).toEqual(old);
  });

  it('reads to an editor from before it as the picture it stands in', () => {
    // That editor knows neither the mode nor its settings: what is left is a whole picture, in its place.
    const { media, video, ...props } = picture({ media: 'video', video: film, art: 'sun' }).props;
    expect([media, video?.url]).toEqual(['video', film.url]);
    const node = { ...picture({}), props };
    expect(node).toEqual({ id: 'pic', type: 'image', props: { art: 'sun' } });
  });
});

describe('times', () => {
  it('read and write as a clock', () => {
    expect([clock(252), clock(3725), clock(5)]).toEqual(['4:12', '1:02:05', '0:05']);
    expect(['4:12', '1:02:05', '90', '4:75', 'x', '', '1:2:3:4'].map(clockSeconds)).toEqual([
      252,
      3725,
      90,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('a video on a page', () => {
  it('is a link that opens in a new tab, with its label, and no frame', () => {
    const html = draw({ media: 'video', video: film });
    expect(html).toContain(`href="${YT}" target="_blank" rel="noopener noreferrer"`);
    expect(html).toContain('YouTube · 4:12');
    expect(html).toContain('Watch on YouTube');
    expect(html).toContain('aria-label="Play Inside the Bakery, on YouTube in a new tab"');
    expect(html).toContain('data-name="Inside the Bakery"');
    expect(html).not.toMatch(/<(iframe|video|script)/);
  });

  it('shows the provider’s still, or my own', () => {
    expect(draw({ media: 'video', video: film, src: '/api/images/a' })).toContain('i.ytimg.com');
    const own = draw({ media: 'video', video: { ...film, own: true }, src: '/api/images/a' });
    expect(own).toContain('src="/api/images/a"');
    expect(own).not.toContain('i.ytimg.com');
  });

  it('is a tidy panel once it is gone, and always a new tab when it may not be embedded', () => {
    const gone = draw({ media: 'video', video: film }, { gone: new Set([YT]) });
    expect(gone).toContain("This video isn't available");
    expect(gone).not.toContain('youtube');
    const tab = draw({ media: 'video', video: film }, { tabOnly: new Set([YT]) });
    expect(tab).not.toContain('youtube-nocookie');
    expect(tab).toContain('Watch on YouTube');
  });

  it('escapes what a person typed', () => {
    const html = draw({
      media: 'video',
      video: { url: YT, title: '"><img src=x onerror=alert(1)>' },
    });
    expect(html).not.toContain('<img src=x');
  });
});

describe('an embed on a page', () => {
  it('is a cover with its button and the cookies line', () => {
    const html = draw({ media: 'embed', embed: web });
    expect(html).toContain('Open Book a Table');
    expect(html).toContain('From tablebell.example.com, which may set cookies.');
    expect(html).not.toContain('data-near');
    expect(html).not.toContain('<iframe');
  });

  it('is a link card when the website refuses', () => {
    const html = draw({ media: 'embed', embed: web }, { refuses: new Set([web.url]) });
    expect(html).toContain('ls-lc');
    expect(html).not.toContain('data-f=');
  });

  // Without min-width:0 the frame's ratio sets the picture's width from the card's height, squeezing the words.
  it('lets a card\u2019s share picture keep its third beside the words', () => {
    const html = draw(
      { media: 'embed', embed: { ...web, poster: '/share.png' } },
      { refuses: new Set([web.url]) },
    );
    expect(html).toContain('aspect-ratio:1200/630;min-width:0;min-height:0;--ls-fit:scale-down');
  });

  it('loads our own file as it nears, view only, with Live under it', () => {
    const html = draw({ media: 'embed', embed: file });
    expect(html).toContain('data-near');
    expect(html).toContain('embed?s=SITECODE&amp;readonly=1');
    expect(html).toContain('Open in liveplanner');
    expect(html).toContain('>Live<');
    expect(draw({ media: 'embed', embed: { ...file, load: 'press' } })).not.toContain('data-near');
    expect(draw({ media: 'embed', embed: { ...file, bar: false } })).not.toContain('ls-emb-bar');
  });

  it('draws the file’s own name and picture for the site’s people alone', () => {
    const { title: _title, ...untitled } = file;
    const embed = { ...untitled, name: 'Zebra Merger', poster: 'data:image/png;base64,AAAA' };
    // The editor and Preview, from what the site keeps; a published page, which knows where to ask, neither.
    for (const editor of [true, false]) {
      const kept = draw({ media: 'embed', embed }, {}, editor);
      expect(kept).toContain('<b>Zebra Merger</b>');
      // Asked through the site's own link each time, never from a picture the site holds.
      expect(kept).toContain('src="/api/previews/share/SITECODE/image.svg"');
      expect(kept).not.toContain('base64');
      expect(kept).not.toContain('data-ask');
    }
    const page = draw({ media: 'embed', embed });
    expect(page).not.toMatch(/Zebra|base64/);
    expect(page).toContain('data-ask="/_file/SITECODE"');
    expect(parseEmbed(embed)).toEqual(embed);
  });

  it('keeps the cover of a file that opens large, which nothing loads before a press', () => {
    for (const props of [{ embed: file, mediaLook: 'card' }, { embed: { ...file, large: true } }]) {
      const html = draw({ media: 'embed', ...props } as NodeProps);
      expect(html).not.toContain('data-soon');
      expect(html).not.toContain('ls-emb-wait"');
      expect(html).toContain('data-big');
    }
  });

  it('waits for a press in a Cover layout, unless its owner says As It Nears', () => {
    const covered = draw({ media: 'embed', embed: file, mediaLook: 'cover' });
    expect(covered).not.toContain('data-near');
    expect(covered).not.toContain('data-soon');
    expect(covered).toContain('Open Live');
    const near = { ...file, load: 'near' as const };
    expect(draw({ media: 'embed', embed: near, mediaLook: 'cover' })).toContain('data-near');
  });

  it('says nothing of a file that has gone', () => {
    for (const html of [
      draw(
        { media: 'embed', embed: file },
        { ...state, gone: new Set(['file:liveplanner:SITECODE']) },
      ),
      draw({ media: 'embed', embed: { ...file, code: '' } }),
    ]) {
      expect(html).toContain("This isn't available any more");
      expect(html).not.toContain('Launch Plan');
      expect(html).not.toContain('SITECODE');
    }
  });

  it('leaves a button beside a gone file neither its link nor its name', () => {
    const item: SiteNode = {
      id: 'item',
      type: 'stack',
      name: 'Item',
      props: {},
      children: [
        picture({ media: 'embed', embed: file }),
        { id: 'go', type: 'button', props: { text: 'Open Live' } },
      ],
    };
    const root: SiteNode = { id: 'root', type: 'section', props: {}, children: [item] };
    const shelf = site({}, { kind: 'embed', root });
    const page = (media: MediaState) => renderSitePage(shelf, 'home', { media }).html;
    expect(page(state)).toContain('data-of="pic"');
    const gone = page({ ...state, gone: new Set(['file:liveplanner:SITECODE']) });
    expect(gone).toContain('Open Live');
    expect(gone).not.toContain('Launch Plan');
    expect(gone).not.toContain('SITECODE');
  });
});

describe('a page’s frames', () => {
  const root = (...kids: SiteNode[]): SiteNode => ({
    id: 'r',
    type: 'section',
    props: {},
    children: kids,
  });
  it('are named from its nodes, each origin once, and only what it uses', () => {
    const kids = [
      picture({ media: 'video', video: film }),
      picture({ media: 'video', video: { url: 'https://vimeo.com/76979871' } }),
      picture({ media: 'video', video: { url: 'https://a.example.com/x.mp4' } }),
      picture({ media: 'embed', embed: web }),
      picture({ media: 'embed', embed: file }),
      picture({ media: 'embed', embed: { kind: 'card', url: 'https://card.example.com/' } }),
      // Kept from before a switch, so not shown.
      picture({ media: 'video', embed: { ...web, url: 'https://unused.example.com/' } }),
      picture({ embed: { ...web, url: 'https://off.example.com/' } }),
      { id: 't', type: 'text', props: { text: 'https://words.example.com' } } as SiteNode,
    ];
    expect(frameOriginsOf([root(...kids, ...kids)], state)).toEqual([
      'https://player.vimeo.com',
      'https://tablebell.example.com',
      'https://www.liveplanner.app',
      'https://www.youtube-nocookie.com',
    ]);
    expect(frameOriginsOf([root()], state)).toEqual([]);
    expect(
      frameOriginsOf([root(...kids)], {
        ...state,
        gone: new Set([YT]),
        refuses: new Set([web.url]),
      }),
    ).toEqual(['https://player.vimeo.com', 'https://www.liveplanner.app']);
  });
});

describe('withoutFileLinks', () => {
  it('takes a file embed’s link and picture out wherever it is, and leaves the rest', () => {
    const file = {
      kind: 'file',
      app: 'liveplanner',
      itemId: 'p1',
      code: 'SECRETCODE',
      title: 'Launch',
      name: 'Zebra Merger',
      poster: 'data:image/png;base64,AAAA',
    };
    const site = {
      sections: [{ root: { props: { embed: file }, children: [{ props: { text: 'Hi' } }] } }],
      components: { a: { props: { embed: file } } },
    };
    const out = withoutFileLinks(site);
    expect(JSON.stringify(out)).not.toMatch(/SECRETCODE|base64|Zebra/);
    expect(out.sections[0]!.root.props.embed).toEqual({
      kind: 'file',
      app: 'liveplanner',
      itemId: 'p1',
      title: 'Launch',
      code: '',
    });
    expect(out.sections[0]!.root.children).toBe(site.sections[0]!.root.children);
  });

  it('gives back the very same site when there is none', () => {
    const site = { sections: [{ props: { embed: { kind: 'web', url: 'https://a.example/' } } }] };
    expect(withoutFileLinks(site)).toBe(site);
  });
});

describe('one with nothing chosen yet', () => {
  it('is the plain picture to a visitor, and says what it waits for in the editor', () => {
    const html = (editor: boolean, media: 'video' | 'embed') =>
      renderSitePage(site({ art: 'sun', media }), 'home', editor ? { editor: true } : {}).html;
    for (const media of ['video', 'embed'] as const) {
      expect(html(false, media)).toContain('<figure');
      expect(html(false, media)).not.toMatch(/ls-md-go|ls-emb/);
      expect(html(true, media)).toContain(media === 'video' ? 'Add a Video' : 'Add an Embed');
    }
  });
});
