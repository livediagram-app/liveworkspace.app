// set_media (docs/specs/024-agents/site-for-agents.md "change_site", docs/specs/030-site/video-and-embeds.md "AI
// tools"): a video or an embed in a picture's place, changed, and taken off again, with what the route found of its link.
import { describe, expect, it } from 'vitest';
import type { SiteChange } from '@livesites/api-schema';
import {
  defaultSiteTheme,
  walkNodes,
  type NodeProps,
  type Site,
  type SiteEmbed,
  type SiteNode,
} from '@livesites/design/site';
import { propsOf } from './content';
import { applySiteChanges } from './index';
import { setMedia, type FoundMedia } from './media';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const FILM: FoundMedia = { video: { url: 'https://vimeo.com/76979871', title: 'The Tour' } };
const WEB: FoundMedia = { embed: { kind: 'web', url: 'https://tablebell.example/book' } };
type Media = Omit<Extract<SiteChange, { op: 'set_media' }>, 'op' | 'section'>;

/** A site with a Video section, then each set_media on it; `found` is what the last one's link was. */
function run(changes: Media[], found?: FoundMedia, variant = 'video.stage') {
  const list: SiteChange[] = [
    { op: 'start', blank: true },
    { op: 'add_section', page: '/', variant },
    ...changes.map((c): SiteChange => ({ op: 'set_media', section: '@new', ...c })),
  ];
  const media = new Map<number, FoundMedia>();
  if (found) changes.forEach((c, i) => c.url !== undefined && media.set(i + 2, found));
  const out = applySiteChanges({ id: 't1', name: 'Site', elements: [] }, list, { links, media });
  if ('refusal' in out) return { refusal: out.refusal };
  const pictures = [...walkNodes(out.tab.site!.sections.at(-1)!.root)].filter(
    (n) => n.type === 'image',
  );
  return { pictures, props: pictures[0]!.props, node: pictures[0]!, line: out.lines.at(-1)! };
}

describe('set_media', () => {
  it('is the only way in: set_node refuses a video or an embed written as a prop', () => {
    for (const key of ['media', 'video', 'embed'])
      expect(() => propsOf({} as Site, { [key]: 'x' }, new Map() as never)).toThrow(/set_media/);
  });

  it('puts a video in the section’s first picture, with its own words and times', () => {
    const out = run([{ url: 'x', title: 'Inside', start: '1:30', length: 200, large: true }], FILM);
    expect(out.props).toMatchObject({
      media: 'video',
      video: { url: 'https://vimeo.com/76979871', title: 'Inside', start: 90, length: 200 },
    });
    expect(out.props!.video!.large).toBe(true);
    expect(out.line).toContain('video https://vimeo.com/76979871');
  });

  it('changes what is there without the link again', () => {
    const out = run([{ url: 'x' }, { title: 'Renamed' }], FILM);
    expect(out.props!.video).toMatchObject({
      url: 'https://vimeo.com/76979871',
      title: 'Renamed',
    });
  });

  it('puts in an embed, with its height at one size, and asks for a title', () => {
    const out = run(
      [{ url: 'x', load: 'near', button: 'Book', bar: false, height: 600, at: 'phone' }],
      WEB,
      'embed.wide',
    );
    expect(out.props!.embed).toMatchObject({ load: 'near', button: 'Book', bar: false });
    expect(out.props!.mediaHeight).toBeUndefined();
    expect(out.node!.overrides?.phone?.mediaHeight).toBe(600);
    expect(out.line).toContain('give it a title');
  });

  it('says a file is public, and a card for what refuses', () => {
    const file: SiteEmbed = {
      kind: 'file',
      app: 'liveplanner',
      itemId: 'p1',
      code: 'SITELINK',
      title: 'Launch',
    };
    const line = run([{ url: 'x' }], { embed: file }, 'embed.wide').line!;
    expect(line).toContain('live liveplanner file "Launch", public to anyone who visits the site');
    expect(line).not.toContain('SITELINK');
    // By its own name until a title is typed, which it needn't be: the page asks the file for its name.
    const { title: _title, ...untitled } = file;
    const named = run([{ url: 'x' }], { embed: { ...untitled, name: 'Q3' } }, 'embed.wide').line!;
    expect(named).toContain('file "Q3", public');
    expect(named).not.toContain('give it a title');
    expect(run([{ url: 'x' }], { embed: untitled }, 'embed.wide').line).toContain('file, public');
    expect(
      run([{ url: 'x' }], { embed: { kind: 'card', url: 'https://bank.example/' } }).line,
    ).toContain('link card https://bank.example/');
  });

  it('takes it off again, leaving the picture', () => {
    const out = run([{ url: 'x' }, { remove: true }], FILM);
    expect(out.props!.media).toBeUndefined();
    expect(out.props!.video).toBeUndefined();
    expect(out.line).toContain('a picture again');
    expect(run([{ url: 'x', height: 500 }], WEB, 'embed.wide').props!.mediaHeight).toBe(500);
  });

  it.each<[string, Media, FoundMedia | undefined, string]>([
    ['a link nothing was found for', { url: 'x' }, undefined, 'media_invalid'],
    ['a change to a picture with none', { title: 'x' }, undefined, 'invalid_change'],
    ['a time that is none', { url: 'x', start: 'soon' }, FILM, 'invalid_change'],
    ['a title too long', { url: 'x', title: 'a'.repeat(201) }, FILM, 'too_long'],
    ['a title that is no words', { url: 'x', title: 4 as never }, FILM, 'invalid_change'],
    ['a height out of bounds', { url: 'x', height: 20 }, WEB, 'invalid_change'],
    [
      'a size there is none of',
      { url: 'x', height: 400, at: 'tv' as never },
      WEB,
      'invalid_change',
    ],
    ['a video that can’t be read', { url: 'x' }, { video: { url: 'nope' } }, 'media_invalid'],
    [
      'an embed that can’t be read',
      { url: 'x' },
      { embed: { kind: 'web', url: 'http://10.0.0.1/' } },
      'media_invalid',
    ],
  ])('refuses %s', (_, change, found, code) => {
    expect(run([change], found).refusal).toMatchObject({ code, change: 2 });
  });

  it('refuses a section with no picture, saying what to add', () => {
    const none = run([{ url: 'x' }], FILM, 'faq.list');
    expect(none.refusal?.message).toContain('Add a Media section');
  });
});

describe('the picture it takes the place of', () => {
  const pic = (id: string, props: NodeProps = {}): SiteNode => ({ id, type: 'image', props });
  const words: SiteNode = { id: 'words', type: 'text', props: { text: 'Hi' } };
  const root: SiteNode = {
    id: 'root',
    type: 'section',
    props: {},
    children: [
      pic('hidden', { hidden: true }),
      words,
      pic('first'),
      pic('second', { media: 'embed' }),
    ],
  };
  const section = { id: 's', pageId: 'home', kind: 'text' as const, root };
  const site: Site = {
    v: 1,
    settings: { name: 'Bakery' },
    theme: defaultSiteTheme(),
    pages: [{ id: 'home', route: '/', title: 'Home' }],
    sections: [section],
  };
  const put = (c: { node?: string; url?: string; title?: string }, on = site, found = WEB) =>
    setMedia(
      on,
      on.sections[0]!,
      { op: 'set_media', section: 's', ...c },
      c.url === undefined ? undefined : found,
      { sections: [], pages: [], nodes: [] } as never,
    );

  it('is the one named, else one that waits for it, never a hidden one', () => {
    expect(put({ url: 'x', node: 'first' }).line).toContain('node first');
    expect(put({ url: 'x' }).line).toContain('node second');
  });

  it('is an item’s own, when one is named', () => {
    const { pictures } = run([{ url: 'x', item: 2, title: 'Second' }], FILM, 'video.tall');
    expect(pictures!.map((p) => p.props.video?.title)).toEqual([
      undefined,
      'Second',
      ...pictures!.slice(2).map(() => undefined),
    ]);
  });

  it('is only ever a picture', () => {
    expect(() => put({ url: 'x', node: 'words' })).toThrow('takes a picture');
  });

  it('keeps an embed that is there when only its words change', () => {
    const { site: on } = put({ url: 'x' });
    expect(put({ title: 'Book' }, on).line).toContain('embed https://tablebell.example/book');
  });
});
