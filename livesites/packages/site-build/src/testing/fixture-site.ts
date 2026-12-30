// A three-page bakery site in the site model's shape, for the build's tests: a header with the nav, a hero with a
// picture, cards, a contact form, and a footer. Test only.

import type { Site, SiteNode } from '@livesites/design/site';

let n = 0;
const id = (p: string) => `${p}${++n}`;
const text = (t: string, textStyle: SiteNode['props']['textStyle'] = 'body'): SiteNode => ({
  id: id('t'),
  type: 'text',
  props: { text: t, textStyle },
});
const stack = (
  direction: 'row' | 'column' | 'grid',
  children: SiteNode[],
  extra: SiteNode['props'] = {},
): SiteNode => ({
  id: id('k'),
  type: 'stack',
  props: { direction, gap: 'md', ...extra },
  children,
});
const section = (children: SiteNode[], extra: SiteNode['props'] = {}): SiteNode => ({
  id: id('r'),
  type: 'section',
  props: { direction: 'column', spacing: 'normal', width: 'normal', ...extra },
  children,
});

export const HERO_SRC = '/api/images/img-hero?d=site-1';
export const CARD_SRC = '/api/images/img-card?d=site-1';

export function bakerySite(): Site {
  n = 0;
  return {
    v: 1,
    settings: {
      name: 'Harbour & Hearth',
      description: 'Slow bread for quick mornings, on Gloucester Road.',
      language: 'en-GB',
      socialImage: HERO_SRC,
    },
    theme: {
      type: {
        heading: 'fraunces',
        body: 'inter',
        headingWeight: 400,
        headingTracking: -0.02,
        scale: 1.333,
        baseSize: 17,
      },
      palette: {
        background: '#f6efe4',
        surface: '#fbf7f0',
        text: '#2b1d14',
        muted: '#5a4636',
        accent: '#b4532a',
        'accent-ink': '#fff8ee',
      },
      shape: 'round',
      motion: 'calm',
    },
    pages: [
      { id: 'home', route: '/', title: 'Home' },
      { id: 'menu', route: '/menu', title: 'Menu', seo: { description: 'Today’s bake.' } },
      { id: 'visit', route: '/visit', title: 'Visit' },
      { id: 'journal', route: '/journal/[slug]', title: 'Journal' },
    ],
    sections: [
      {
        id: 'hdr',
        pageId: '@header',
        kind: 'header',
        root: section([
          stack('row', [text('Harbour & Hearth', 'h3'), { id: 'nav1', type: 'nav', props: {} }]),
        ]),
      },
      {
        id: 'hero',
        pageId: 'home',
        kind: 'hero',
        root: section([
          stack('row', [
            stack('column', [
              text('Gloucester Road, Bristol', 'eyebrow'),
              text('Slow bread for quick mornings.', 'display'),
              text('Naturally leavened loaves, laminated pastry and good coffee.', 'lead'),
              {
                id: 'cta1',
                type: 'button',
                props: {
                  text: "See today's bake",
                  variant: 'primary',
                  link: { kind: 'page', pageId: 'menu' },
                },
              },
            ]),
            {
              id: 'heroimg',
              type: 'image',
              props: { src: HERO_SRC, alt: 'A scored sourdough loaf' },
            },
          ]),
        ]),
      },
      {
        id: 'cards',
        pageId: 'home',
        kind: 'work',
        root: section([
          text("Today's bake", 'h2'),
          stack(
            'grid',
            [1, 2, 3].map((i) =>
              stack('column', [
                { id: `cardimg${i}`, type: 'image', props: { src: CARD_SRC, alt: `Loaf ${i}` } },
                text(`Loaf ${i}`, 'h3'),
                text('36-hour ferment.'),
              ]),
            ),
            { columns: 3, phoneLayout: 'stack' },
          ),
        ]),
      },
      {
        id: 'menu1',
        pageId: 'menu',
        kind: 'text',
        root: section([
          text('The menu', 'h1'),
          text('Country sourdough, seeded rye, cardamom knots.'),
        ]),
      },
      {
        id: 'visit1',
        pageId: 'visit',
        kind: 'contact',
        root: section([
          text('Visit us', 'h2'),
          { id: 'f1', type: 'field', props: { text: 'Your name', fieldKind: 'text' } },
          { id: 'f2', type: 'field', props: { text: 'Email', fieldKind: 'email' } },
        ]),
      },
      {
        id: 'ftr',
        pageId: '@footer',
        kind: 'footer',
        root: section([text('214 Gloucester Road, Bristol', 'small')]),
      },
    ],
  };
}
