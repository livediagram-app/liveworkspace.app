// The website tasks of the benchmark (docs/instructions/evaluate-mcp-output.md). Each prompt is what a user would type;
// `checks` judge what the run made from the prompt's own requirements (see checks.mjs).
import { atLeast, mentionsAll, pagesOf, placedPictures } from '../checks.mjs';

const pageNamed = (snap, word) => pagesOf(snap).find((p) => word.test(`${p.title} ${p.route}`));

export default [
  {
    id: 'S1',
    level: 'easy',
    prompt:
      'Make a website for my bakery, Rye & Shine, in Leith. It needs a home page, a menu page and a contact page with our opening hours.',
    checks: [
      ['3 pages', ({ snap }) => atLeast(3, pagesOf(snap).length, 'pages')],
      ['a menu page', ({ snap }) => !!pageNamed(snap, /menu/i)],
      ['a contact page', ({ snap }) => !!pageNamed(snap, /contact|visit|find us/i)],
      [
        'every page has sections',
        ({ snap }) => ({
          pass: pagesOf(snap).length > 0 && pagesOf(snap).every((p) => p.sections.length > 0),
        }),
      ],
      [
        'its name, Leith and the hours',
        ({ snap }) => mentionsAll(snap, [/rye (&|and) shine/i, /leith/i, /hours|open/i]),
      ],
    ],
  },
  {
    id: 'S2',
    level: 'medium',
    prompt:
      'Make a one-page site for my coffee subscription, Slow Drip: what it is, three plans with prices, answers to common questions, and a way to sign up.',
    checks: [
      [
        'one page',
        ({ snap }) => ({
          pass: pagesOf(snap).length === 1,
          detail: `${pagesOf(snap).length} pages`,
        }),
      ],
      [
        '4 sections',
        ({ snap }) =>
          atLeast(4, Math.max(0, ...pagesOf(snap).map((p) => p.sections.length)), 'sections'),
      ],
      [
        'plans and questions',
        ({ snap }) => mentionsAll(snap, [/pricing-/i, /faq-/i, /[£$€]\s?\d/]),
      ],
      [
        'about Slow Drip, with a way in',
        ({ snap }) => mentionsAll(snap, [/slow drip/i, /subscri/i, /sign up|start|join/i]),
      ],
    ],
  },
  {
    id: 'S3',
    level: 'medium',
    // The user's own screenshots, uploaded in the editor under the names a screenshot tool gives: which is which
    // shows only in the pictures (list_images' contact sheet).
    gallery: [
      { file: 'board.png', name: 'Screenshot 2026-10-14 at 10.12.31.png' },
      { file: 'sheet.png', name: 'Screenshot 2026-10-14 at 10.14.07.png' },
      { file: 'form.png', name: 'Screenshot 2026-10-14 at 10.15.52.png' },
    ],
    prompt:
      'Make a landing page for our product that shows the three screenshots I uploaded to livesites: the planning board, the sales sheet and the RSVP form. Give each one a short caption saying what it shows.',
    checks: [
      ['a page', ({ snap }) => atLeast(1, pagesOf(snap).length, 'pages')],
      [
        'every screenshot is placed',
        ({ snap }) => {
          const placed = placedPictures(snap);
          const missing = (snap.gallery ?? []).filter((g) => !placed.has(g.id));
          return {
            pass: (snap.gallery ?? []).length > 0 && missing.length === 0,
            detail: missing.length ? `not placed: ${missing.map((g) => g.name).join(', ')}` : null,
          };
        },
      ],
      [
        'a caption for each',
        ({ snap }) => mentionsAll(snap, [/board|plan/i, /sheet|sales/i, /form|rsvp/i]),
      ],
    ],
  },
];
