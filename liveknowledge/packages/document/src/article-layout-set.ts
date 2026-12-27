// How an article's blocks are set when laid out without a browser (article-layout-estimate.ts): each block's size,
// weight, face and margins as app/article-pages.css sets it. The words and the lines they break into are
// @liveworkspace/article/article-lines.

import type { ArticleBlock } from '@liveworkspace/article/article-flow';

// How a block is set (app/article-pages.css): its size as a share of the body size, weight, face, line height (null:
// the body's), margins above and below in body lines, its left indent in px, and its colour.
export type Set = {
  scale: number;
  weight: string;
  italic?: boolean;
  heading?: boolean;
  mono?: boolean;
  leading: number | null;
  above: number;
  below: number;
  indent: number;
  muted?: boolean;
  ruled?: boolean;
};

export function setOf(b: ArticleBlock, para: number, rules: 'none' | 'title' | 'headings'): Set {
  const head = (
    scale: number,
    weight: string,
    above: number,
    below: number,
    leading = 1.25,
  ): Set => ({
    scale,
    weight,
    heading: true,
    leading,
    above,
    below,
    indent: 0,
  });
  if (b.type === 'list')
    return {
      scale: 1,
      weight: '400',
      leading: null,
      above: 0,
      below: 0.25,
      indent: 28 * ((b.level ?? 0) + 1),
    };
  if (b.type === 'code')
    return {
      scale: 14 / 16,
      weight: '400',
      mono: true,
      leading: 1.55,
      above: 0.5,
      below: 0.75,
      indent: 14,
    };
  if (b.type !== 'paragraph')
    return { scale: 1, weight: '400', leading: null, above: 0, below: 0, indent: 0 };
  switch (b.style) {
    case 'title':
      return { ...head(40 / 16, '700', 0, 0.5, 1.15), ruled: rules !== 'none' };
    case 'subtitle':
      return {
        scale: 20 / 16,
        weight: '400',
        leading: null,
        above: 0,
        below: 1,
        indent: 0,
        muted: true,
      };
    case 'h1':
      return { ...head(28 / 16, '700', 1.2, 0.4), ruled: rules === 'headings' };
    case 'h2':
      return { ...head(22 / 16, '650', 1, 0.3), ruled: rules === 'headings' };
    case 'h3':
      return { ...head(18 / 16, '650', 0.8, 0.2), ruled: rules === 'headings' };
    case 'quote':
      return {
        scale: 18 / 16,
        weight: '400',
        italic: true,
        leading: null,
        above: 0.5,
        below: 0.75,
        // Its 3 px bar and the 16 px after it.
        indent: 19,
      };
    default:
      return { scale: 1, weight: '400', leading: null, above: 0, below: para, indent: 0 };
  }
}
