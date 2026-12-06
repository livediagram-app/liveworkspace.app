// Fixture tabs for the office export tests (docs/specs/020-import-export/blueprints/office-export.md "Testing"): an
// article tab with every block kind, and the long article the speed tests time. Test-only.

import {
  createImage,
  createShape,
  layOutPages,
  withArticleFlow,
  withPageKindChosen,
  pagesOf,
  type ArticleBlock,
  type LaidOutPage,
  type Tab,
} from '@liveknowledge/document';
import type { PageDrawer } from './page-drawer';

// The smallest valid PNG (one transparent pixel): what the fake drawer hands back.
export const ONE_PIXEL_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (c) => c.charCodeAt(0),
);

/** A drawer that records what it was asked to draw and hands back one pixel. */
export function fakeDrawer(): PageDrawer & {
  regions: {
    page: string;
    ids: string[];
    rect: { x: number; y: number; width: number; height: number };
  }[];
  backgrounds: string[];
} {
  const regions: {
    page: string;
    ids: string[];
    rect: { x: number; y: number; width: number; height: number };
  }[] = [];
  const backgrounds: string[] = [];
  return {
    regions,
    backgrounds,
    region: async (page, ids, rect) => {
      regions.push({ page: page.id, ids: [...ids], rect });
      return ONE_PIXEL_PNG;
    },
    background: async (page) => {
      backgrounds.push(page.id);
      return ONE_PIXEL_PNG;
    },
  };
}

/** One of every article block, with every run format, and a zone of each kind and wrap. */
export function everyBlockArticle(): { tab: Tab; pages: LaidOutPage[] } {
  const blank: Tab = {
    id: 'article',
    name: 'Article',
    elements: [],
    pages: [{ id: 'a-1', orientation: 'portrait' }],
    templateChosen: true,
  };
  const chosen = withPageKindChosen(blank, 'a-1', 'article', 'flow-1')!;
  const laid = layOutPages(pagesOf(chosen));
  const page = laid[0]!;
  const image = {
    ...createImage(0, 0),
    id: 'zone-image',
    x: page.rect.x + 120,
    y: page.rect.y + 400,
    width: 300,
    height: 200,
  };
  const shape = {
    ...createShape('square', 0, 0),
    id: 'zone-shape',
    x: page.rect.x + 120,
    y: page.rect.y + 700,
  };
  const blocks: ArticleBlock[] = [
    { id: 'b1', type: 'paragraph', style: 'title', runs: [{ text: 'The Report' }] },
    { id: 'b2', type: 'paragraph', style: 'subtitle', runs: [{ text: 'A subtitle' }] },
    { id: 'b3', type: 'paragraph', style: 'h1', runs: [{ text: 'Heading one' }] },
    { id: 'b4', type: 'paragraph', style: 'h2', runs: [{ text: 'Heading two' }] },
    { id: 'b5', type: 'paragraph', style: 'h3', runs: [{ text: 'Heading three' }] },
    {
      id: 'b6',
      type: 'paragraph',
      align: 'justify',
      runs: [
        { text: 'Bold ', b: true },
        { text: 'italic ', i: true },
        { text: 'under ', u: true },
        { text: 'struck ', s: true },
        { text: 'code ', code: true },
        { text: 'up', sup: true },
        { text: 'down', sub: true },
        { text: ' a link', href: 'https://example.com/a?b=1&c=2' },
        { text: ' red', color: '#dc2626' },
        { text: ' lit', hl: '#fef08a' },
        { text: '\nafter a break' },
      ],
    },
    { id: 'b7', type: 'paragraph', style: 'quote', runs: [{ text: 'A quote' }] },
    { id: 'b8', type: 'list', list: 'bullet', runs: [{ text: 'Bullet' }] },
    { id: 'b9', type: 'list', list: 'bullet', level: 1, runs: [{ text: 'Nested bullet' }] },
    { id: 'b10', type: 'list', list: 'numbered', runs: [{ text: 'First' }] },
    { id: 'b11', type: 'list', list: 'numbered', runs: [{ text: 'Second' }] },
    { id: 'b12', type: 'list', list: 'todo', runs: [{ text: 'To do' }] },
    { id: 'b13', type: 'list', list: 'todo', checked: true, runs: [{ text: 'Done' }] },
    { id: 'b13b', type: 'list', list: 'todo', level: 2, runs: [{ text: 'Nested to do' }] },
    { id: 'b14', type: 'code', text: 'const a = 1;\n  return a;' },
    { id: 'b15', type: 'divider' },
    {
      id: 'z1',
      type: 'zone',
      zone: 'object',
      width: 300,
      height: 200,
      at: { page: page.id, x: 120, y: 400 },
    },
    { id: 'b16', type: 'pageBreak' },
    {
      id: 'z2',
      type: 'zone',
      zone: 'drawing',
      wrap: 'left',
      width: 400,
      height: 240,
      at: { page: page.id, x: 100, y: 680 },
    },
    { id: 'b17', type: 'paragraph', runs: [{ text: 'Text beside the drawing' }] },
    // A zone never laid out has nothing to draw.
    { id: 'z3', type: 'zone', zone: 'object', width: 100, height: 100 },
    { id: 'b18', type: 'paragraph', style: 'h1', runs: [] },
    { id: 'b19', type: 'paragraph', runs: [] },
  ];
  const tab = { ...withArticleFlow(chosen, 'flow-1', { blocks }), elements: [image, shape] };
  return { tab, pages: laid };
}

/** An article of `pages` pages' worth of writing: a heading, five paragraphs, a list and a zone a page. */
export function longArticleTab(pages: number): { tab: Tab; pages: LaidOutPage[] } {
  const { tab: base, pages: laid } = everyBlockArticle();
  const page = laid[0]!;
  const blocks: ArticleBlock[] = [];
  for (let p = 0; p < pages; p++) {
    blocks.push({
      id: `h${p}`,
      type: 'paragraph',
      style: 'h1',
      runs: [{ text: `Section ${p + 1}` }],
    });
    for (let k = 0; k < 5; k++)
      blocks.push({
        id: `p${p}-${k}`,
        type: 'paragraph',
        runs: [{ text: 'A sentence of the article that runs long enough to wrap. '.repeat(4) }],
      });
    blocks.push({ id: `l${p}`, type: 'list', list: 'numbered', runs: [{ text: 'An item' }] });
    blocks.push({
      id: `z${p}`,
      type: 'zone',
      zone: 'object',
      width: 300,
      height: 200,
      at: { page: page.id, x: 120, y: 400 },
    });
  }
  return { tab: withArticleFlow(base, 'flow-1', { blocks }), pages: laid };
}
