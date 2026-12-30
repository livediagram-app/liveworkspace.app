import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { siteViewOf } from '@livesites/agent-verbs';
import { atLeast, mentionsAll, pagesOf, placedPictures, runChecks } from './checks.mjs';

const screens = {
  sites: [
    {
      id: 'd1',
      name: 'Coffee',
      view: 'site "Coffee": 1 page, 1 section\npage 1 p1 / "Welcome" (home)\n  1 s1 hero-split "Pick your roast"',
      pages: [
        'page 1 p1 / "Welcome" (home)\n  n1 image [src /api/images/shot-1?d=d1]\n  n2 text "Sign up"',
      ],
    },
  ],
};

describe('readers', () => {
  it('names what is missing, and counts against a floor', () => {
    expect(mentionsAll(screens, [/welcome/i, /payment/i])).toEqual({
      pass: false,
      detail: 'missing: payment',
    });
    expect(mentionsAll(screens, [/coffee/i, /sign up/i]).pass).toBe(true);
    expect(atLeast(5, 3, 'pages')).toEqual({ pass: false, detail: '3 pages, wanted 5+' });
  });

  it('finds the gallery pictures the pages place', () => {
    expect([...placedPictures(screens)]).toEqual(['shot-1']);
    expect(placedPictures({ sites: [] }).size).toBe(0);
  });
});

describe('pagesOf', () => {
  it('reads each page line and its sections', () => {
    expect(pagesOf(screens)).toEqual([
      {
        siteId: 'd1',
        n: 1,
        id: 'p1',
        route: '/',
        title: 'Welcome',
        sections: [{ id: 's1', variant: 'hero-split' }],
      },
    ]);
  });

  // Against the view the tools really answer, so a change to its lines fails here rather than in a round.
  it('reads the site view as the tools print it', async () => {
    const site = buildSiteFromTemplate(SITE_TEMPLATES[0]);
    const api = {
      json: async () => ({
        state: 'off',
        address: null,
        changes: null,
        can: { publish: true, manage: true, signedIn: true },
      }),
      text: async () => ({ body: '', etag: null }),
    } as never;
    const read = await siteViewOf(
      api,
      'd1',
      { id: 't1', name: 'T', orderIndex: 0, rev: 1, elements: [], site } as never,
      { budget: 50_000 },
    );
    expect(read.ok).toBe(true);
    const pages = pagesOf({ sites: [{ id: 'd1', view: read.ok ? read.text : '' }] });
    expect(pages.map((p) => [p.id, p.route, p.title])).toEqual(
      site.pages.map((p) => [p.id, p.route, p.title]),
    );
    expect(pages.flatMap((p) => p.sections.map((s) => s.id)).length).toBe(
      site.sections.filter((s) => site.pages.some((p) => p.id === s.pageId)).length,
    );
  });
});

describe('runChecks', () => {
  it('adds the base checks, keeps a reason and fails a check that throws', () => {
    const task = {
      checks: [
        ['has a welcome', ({ snap }: { snap: typeof screens }) => mentionsAll(snap, [/welcome/i])],
        [
          'throws',
          () => {
            throw new Error('boom');
          },
        ],
      ],
    };
    expect(runChecks(task, { snap: screens, run: { finalText: 'Done' } })).toEqual([
      { name: 'made something', pass: true, detail: null },
      { name: 'replied', pass: true, detail: null },
      { name: 'has a welcome', pass: true, detail: null },
      { name: 'throws', pass: false, detail: 'check threw: boom' },
    ]);
    expect(
      runChecks({ checks: [] }, { snap: { sites: [] }, run: { finalText: ' ' } }).map(
        (c: { pass: boolean }) => c.pass,
      ),
    ).toEqual([false, false]);
  });
});
