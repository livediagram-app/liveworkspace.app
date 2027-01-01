import { describe, expect, it } from 'vitest';
import type { FormAnswers } from '@livesites/api-schema/site-visits';
import type { Site, SiteLink, SiteNode } from '@livesites/design/site';
import { liveStatus } from '@/components/publish/publish-testing';
import { blankSite } from '@livesites/templates/site';
import { addPage } from '@livesites/design/site';
import { answersSoFar, fixesByPage, newAnswers, siteProblems } from './dashboard-problems';

// docs/specs/040-publishing/site-dashboard.md "Needs You".
const node = (id: string, props: SiteNode['props'], type: SiteNode['type'] = 'link'): SiteNode =>
  ({ id, type, props }) as SiteNode;

/** A site with nothing wrong, then whatever is put on its second page. */
function site(children: SiteNode[] = []): Site {
  const s = addPage(blankSite('Shop'), 'Visit').site;
  const [home, visit] = s.pages;
  const section = (id: string, pageId: string, kids: SiteNode[]) => ({
    id,
    pageId,
    kind: 'custom' as const,
    root: { id: `${id}-root`, type: 'box' as const, props: {}, children: kids },
  });
  return {
    ...s,
    settings: { ...s.settings, socialImage: 'https://img.example/card.jpg' },
    sections: [
      section('a', home!.id, [
        node('ok', { text: 'Visit', link: { kind: 'page', pageId: visit!.id } }),
      ]),
      section('b', visit!.id, children),
    ] as unknown as Site['sections'],
  };
}
const link = (l: SiteLink) => site([node('n1', { text: 'x', link: l })]);
const titles = (s: Site, opts?: Parameters<typeof siteProblems>[1]) =>
  siteProblems(s, opts).map((p) => [p.title, p.line, p.action.kind]);

describe('the problems', () => {
  it('are none on a site with none', () => expect(siteProblems(site())).toEqual([]));

  it.each([
    [{ kind: 'page', pageId: 'deleted' }, 'The page it goes to was deleted'],
    [{ kind: 'section', sectionId: 'deleted' }, 'The section it goes to was deleted'],
    [{ kind: 'url', url: '/nowhere?x=1' }, '/nowhere isn’t a page of this site'],
  ] as [SiteLink, string][])('find a link that goes nowhere: %o', (l, line) => {
    const [p] = siteProblems(link(l));
    expect(p).toMatchObject({
      title: 'A link on Visit no longer works',
      line,
      action: { kind: 'show', target: { sectionId: 'b', nodeId: 'n1' } },
    });
  });

  it('leave a good link alone, its own addresses and a collection’s posts included', () => {
    const s = link({ kind: 'url', url: '/visit/?from=menu' });
    const own = s.pages[1]!.route;
    expect(siteProblems(link({ kind: 'url', url: `${own}/?x#y` }))).toEqual([]);
    expect(siteProblems(link({ kind: 'url', url: 'https://ok.example/' }))).toEqual([]);
    expect(siteProblems(link({ kind: 'email', email: 'a@b.example' }))).toEqual([]);
    const posts = link({ kind: 'url', url: '/journal/first' });
    posts.pages.push({ id: 'p', route: '/journal/[slug]', title: 'Post' });
    expect(siteProblems(posts)).toEqual([]);
  });

  it('name a website that is gone, or its page', () => {
    const s = link({ kind: 'url', url: 'https://www.harbourmarket.example/stalls' });
    const url = 'https://www.harbourmarket.example/stalls';
    expect(titles(s, { gone: [{ url, why: 'no_site' }] })[0]![1]).toBe(
      'harbourmarket.example can’t be found',
    );
    expect(titles(s, { gone: [{ url, why: 'not_found' }] })[0]![1]).toBe(
      'The page it goes to on harbourmarket.example is gone',
    );
  });

  it('name a page with no title, and open its settings', () => {
    const s = site();
    s.pages[1]!.title = ' ';
    expect(siteProblems(s)).toEqual([
      expect.objectContaining({
        title: `The page at ${s.pages[1]!.route} has no title`,
        action: { kind: 'page', pageId: s.pages[1]!.id },
      }),
    ]);
  });

  it('say how many pages share words only, until the site or every page has a picture', () => {
    const s = site();
    delete s.settings.socialImage;
    expect(titles(s)).toEqual([
      ['No social picture', 'Shared links to all 2 pages show words only', 'picture'],
    ]);
    s.pages[0]!.seo = { image: 'https://img.example/a.jpg' };
    expect(titles(s)[0]![1]).toBe('Shared links to 1 page show words only');
    s.pages[1]!.seo = { image: 'https://img.example/b.jpg' };
    expect(titles(s)).toEqual([]);
  });

  it('gather pictures with no description and placeholder links, each pointing at the first', () => {
    const s = site([
      node('i1', { src: 'https://img.example/1.jpg' }, 'image'),
      node('i2', { src: 'https://img.example/2.jpg', alt: ' ' }, 'image'),
      node('i3', { src: 'https://img.example/3.jpg', alt: 'Bread' }, 'image'),
      node('s1', { text: 'Instagram', link: { kind: 'url', url: 'https://www.instagram.com/' } }),
    ]);
    expect(titles(s).map(([t]) => t)).toEqual([
      'A social link still needs your page',
      '2 pictures have no description',
    ]);
    expect(siteProblems(s)[1]!.action).toMatchObject({ target: { nodeId: 'i1' } });
  });

  it('put a stopped publish first', () => {
    const s = link({ kind: 'page', pageId: 'deleted' });
    const status = {
      ...liveStatus(),
      stopped: [
        {
          at: 1,
          ruleId: 'r',
          rule: 'Publish on Friday',
          error: 'checks_failed' as const,
          message: 'A link is broken.',
          problems: [],
        },
      ],
    };
    expect(titles(s, { status })[0]).toEqual([
      'Publish on Friday didn’t go live',
      'A link is broken.',
      'publish',
    ]);
  });

  it('count for the page they are on', () => {
    const s = link({ kind: 'page', pageId: 'deleted' });
    s.pages[1]!.title = '';
    expect(fixesByPage(siteProblems(s))).toEqual(new Map([[s.pages[1]!.id, 2]]));
  });
});

describe('new answers', () => {
  const form = (over: Partial<FormAnswers>): FormAnswers => ({
    sectionId: 's1',
    kind: 'form',
    name: 'Order Form',
    route: '/',
    total: 38,
    unseen: 3,
    planId: 'p1',
    tabId: 't1',
    ...over,
  });
  it('say how many, where they are kept and open it', () => {
    expect(newAnswers([form({})])).toEqual([
      expect.objectContaining({
        title: 'Order Form, 3 new answers',
        line: '38 answers in Order Form',
        action: { kind: 'plan', planId: 'p1', tabId: 't1' },
      }),
    ]);
    const [plan] = newAnswers([
      form({ kind: 'plan', name: 'Enquiries', tabId: undefined, unseen: 1, total: 1 }),
    ]);
    expect(plan).toMatchObject({
      title: 'Contact Form, 1 new answer',
      line: '1 answer sent to Enquiries',
      action: { kind: 'plan', planId: 'p1', sectionId: 's1' },
    });
    const [email] = newAnswers([form({ kind: 'email', name: '', planId: undefined })]);
    expect(email).toMatchObject({
      line: '38 answers sent to the owner’s email',
      action: { kind: 'seen', sectionId: 's1' },
    });
    expect(newAnswers([form({ unseen: 0 })])).toEqual([]);
  });
  it('are all seen in an all clear', () => {
    expect(answersSoFar([form({ unseen: 0 }), form({ total: 4 })])).toBe(
      '42 answers so far, all seen.',
    );
    expect(answersSoFar([])).toBeNull();
  });
});
