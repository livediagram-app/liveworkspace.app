// Pictures in an agent's write (docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a page's Markdown").
import { describe, expect, it } from 'vitest';
import {
  articleMarkdownWithPictures,
  articlesOf,
  type ImageElement,
  type Tab,
} from '@liveknowledge/document';
import { applyArticleWrite } from './article-write';
import { newPageFromMarkdown } from './new-page';
import { withPictureAlts } from './picture-reader';

const ID = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';
const OTHER = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const sizes = new Map([
  [ID, { width: 1200, height: 800 }],
  [OTHER, { width: 300, height: 200 }],
]);

const flowOf = (tab: Tab) => Object.values(articlesOf(tab))[0]!;
const images = (tab: Tab) => tab.elements.filter((e): e is ImageElement => e.type === 'image');
const zones = (tab: Tab) => flowOf(tab).blocks.filter((b) => b.type === 'zone');

function made(markdown: string, given = sizes): Tab {
  const out = newPageFromMarkdown({ id: 'pg', title: 'Welcome Email', markdown }, undefined, given);
  if ('refusal' in out) throw new Error(out.refusal.message);
  return out.tab;
}

const write = (tab: Tab, markdown: string, mode: 'replace' | 'append' = 'replace') =>
  applyArticleWrite(tab, { markdown, mode }, {}, undefined, new Map());

describe('pictures in an agent write', () => {
  it('places a gallery picture as a zone holding it, with its alt, on the page', () => {
    const tab = made(`## What It Looks Like\n\n![The welcome email](${ID})\n\nSent on sign-up.`);
    const [image] = images(tab);
    expect(image).toMatchObject({ imageId: ID, alt: 'The welcome email', naturalWidth: 1200 });
    const [zone] = zones(tab);
    expect(zone).toMatchObject({ type: 'zone', zone: 'object', align: 'left' });
    // Settled where the writing puts it, not parked off the page.
    expect(zone?.type === 'zone' && zone.at!.x).toBeGreaterThan(0);
    expect(flowOf(tab).blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'paragraph',
      'zone',
      'paragraph',
    ]);
  });

  it('places several pictures, the same one twice, each in a zone of its own', () => {
    const tab = made(`![a](${ID})\n\n![b](${OTHER})\n\n![a again](${ID})`);
    expect(images(tab).map((i) => i.imageId)).toEqual([ID, OTHER, ID]);
    expect(new Set(zones(tab).map((z) => z.id)).size).toBe(3);
  });

  it('refuses an id the gallery does not hold, naming it, and writes nothing', () => {
    const out = newPageFromMarkdown(
      { id: 'pg', title: 'T', markdown: `![x](${ID})` },
      undefined,
      new Map(),
    );
    expect(out).toEqual({
      refusal: expect.objectContaining({
        code: 'picture_not_in_gallery',
        message: expect.stringContaining(ID),
      }),
    });
  });

  it('reads a picture as its words without sizes to place by, as before', () => {
    const out = newPageFromMarkdown({ id: 'pg', title: 'T', markdown: `![x](${ID})` });
    if ('refusal' in out) throw new Error('refused');
    expect(images(out.tab)).toEqual([]);
  });

  it('reads a page back with its picture and keeps it when written back', () => {
    const tab = made(`Intro\n\n![The welcome email](${ID})\n\nOutro`);
    const md = articleMarkdownWithPictures(tab, flowOf(tab));
    expect(md).toContain(`![The welcome email](${ID})`);
    const again = write(tab, md);
    if ('refusal' in again) throw new Error(again.refusal.message);
    expect(zones(again.tab).map((z) => z.id)).toEqual(zones(tab).map((z) => z.id));
    expect(images(again.tab)).toEqual(images(tab));
    expect(articleMarkdownWithPictures(again.tab, flowOf(again.tab))).toBe(md);
  });

  it('sets a kept picture’s description from its alt, and takes an empty one away', () => {
    const tab = made(`![Old words](${ID})`);
    const renamed = write(tab, `![New words](${ID})`);
    if ('refusal' in renamed) throw new Error(renamed.refusal.message);
    expect(images(renamed.tab)[0]!.alt).toBe('New words');
    const bare = write(renamed.tab, `![](${ID})`);
    if ('refusal' in bare) throw new Error(bare.refusal.message);
    expect(images(bare.tab)[0]!.alt).toBeUndefined();
  });

  it('removes a picture the rewrite leaves out, with its zone', () => {
    const tab = made(`Intro\n\n![x](${ID})`);
    const out = write(tab, 'Intro');
    if ('refusal' in out) throw new Error(out.refusal.message);
    expect(images(out.tab)).toEqual([]);
    expect(zones(out.tab)).toEqual([]);
  });

  it('appends a picture beside an append’s own picture, in slots of their own', () => {
    const tab = made('Intro');
    const out = applyArticleWrite(
      tab,
      {
        markdown: `More\n\n![b](${OTHER})`,
        mode: 'append',
        picture: { imageId: ID, width: 640, height: 480 },
      },
      {},
      undefined,
      sizes,
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    expect(images(out.tab).map((i) => i.imageId)).toEqual([OTHER, ID]);
    expect(out.lines.some((l) => l.includes('Placed a picture'))).toBe(true);
  });

  it('places a picture the page shows elsewhere by its size there', () => {
    const tab = made(`![a](${ID})`);
    const out = applyArticleWrite(
      tab,
      { markdown: `![b](${ID})`, mode: 'append' },
      {},
      undefined,
      new Map(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    expect(images(out.tab).map((i) => i.imageId)).toEqual([ID, ID]);
  });
});

describe('a picture with no size to place it by', () => {
  it('is refused, naming the first such picture', () => {
    const tab = made('Intro');
    const withOthers: Tab = {
      ...tab,
      elements: [
        ...tab.elements,
        { id: 'words', type: 'text', x: 0, y: 0, width: 10, height: 10, label: 'Hi' } as never,
        { id: 'bare', type: 'image', x: 0, y: 0, width: 10, height: 10, imageId: ID } as never,
      ],
    };
    const out = applyArticleWrite(
      withOthers,
      { markdown: `![](${ID})\n\n![](${OTHER})`, mode: 'append' },
      {},
      undefined,
      new Map(),
    );
    expect('refusal' in out && out.refusal.message).toContain(ID);
    expect('refusal' in out && out.refusal.message).not.toContain(OTHER);
  });

  it('places a picture with no alt with no description', () => {
    expect(images(made(`![](${ID})`))[0]!.alt).toBeUndefined();
  });
});

describe('withPictureAlts', () => {
  it('sets a description on a picture that had none, and leaves other elements alone', () => {
    const tab = made(`![](${ID})`);
    const words = { id: 'words', type: 'text', x: 0, y: 0, width: 1, height: 1 } as never;
    const withWords: Tab = { ...tab, elements: [...tab.elements, words] };
    const id = images(tab)[0]!.id;
    const out = withPictureAlts(
      withWords,
      new Map([
        [id, 'Now said'],
        ['words', 'x'],
      ]),
    );
    expect(images(out)[0]!.alt).toBe('Now said');
    expect(out.elements.find((e) => e.id === 'words')).toBe(words);
  });

  it('leaves the tab as it was when nothing changes', () => {
    const tab = made(`![same](${ID})`);
    const id = images(tab)[0]!.id;
    expect(withPictureAlts(tab, new Map())).toBe(tab);
    expect(withPictureAlts(tab, new Map([[id, 'same']]))).toBe(tab);
  });
});
