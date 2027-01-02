import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isTemplateKind as livediagramKind } from '@livediagram/templates';
import { isTemplateKind as livedesignKind } from '@livedesign/templates';
import { isTemplateKind as livedocumentsKind } from '@livedocuments/templates';
import { isTemplateKind as livehuddleKind } from '@livehuddle/templates';
import { isTemplateKind as liveknowledgeKind } from '@liveknowledge/templates';
import { isTemplateKind as liveplannerKind } from '@liveplanner/templates';
import { allArticles } from '@liveworkspace/help-registry/catalogue';
import {
  BLOG_ARTICLES,
  BLOG_TOPICS,
  articleBySlug,
  articleWords,
  readMinutes,
  readNext,
  type BlogArticle,
} from './index';
import { inlineLinks } from './inline';

// The blog's guides (liveworkspace/docs/specs/010-site/site.md "The Blog"): every field a page, the feed and the
// structured data read is there and well formed, every help link is an article that exists (on the host that serves it),
// and every template link opens a template the app has. A claim whose article moves fails here rather than sending a
// reader to a page that no longer says it.

const HELP_APP = new URL('../../../help/app/', import.meta.url);

/** Every link a guide writes, in its words and its call to open the board. */
function linksOf(article: BlogArticle): string[] {
  const lines: string[] = [article.answer];
  for (const section of article.sections)
    for (const block of section.blocks) {
      if (block.kind === 'p') lines.push(block.text);
      else if (block.kind === 'list') lines.push(...block.items);
      else if (block.kind === 'steps') lines.push(...block.steps.map((s) => s.body));
      else if (block.kind === 'table') lines.push(...block.rows.flat());
      else if (block.kind === 'compare') lines.push(block.caption);
    }
  for (const { answer } of article.faq) lines.push(answer);
  return [...lines.flatMap(inlineLinks), article.try.href];
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

describe('the blog’s guides', () => {
  it('lists the guides newest first, each slug once', () => {
    expect(BLOG_ARTICLES.map((a) => a.slug)).toEqual([
      'diagram-version-control',
      'move-from-lucidchart',
      'terraform-diagram',
      'open-visio-file',
      'mermaid-diagram-editor',
      'move-from-asana',
      'user-story-map',
      'customer-journey-map',
      'client-onboarding',
      'content-calendar',
      'standard-operating-procedure',
      'er-diagram',
      'org-chart',
      'simple-crm',
      'website-wireframe',
      'business-proposal',
      'virtual-all-hands',
      'training-course',
      'fishbone-diagram',
      'project-brief',
      'swot-analysis',
      'import-trello-board',
      'gantt-chart',
      'move-from-confluence',
      'raci-matrix',
      'leave-jira',
      'planning-poker',
      'claude-architecture-diagram',
      'ai-knowledge-base',
      'mobile-app-wireframe',
      'quarterly-business-review',
      'sprint-planning',
      '30-60-90-day-plan',
      'incident-postmortem',
      'okrs',
      'public-roadmap',
      'sprint-retrospective',
      'connect-claude-to-project-board',
      'process-map',
      'virtual-office-remote-teams',
      'move-wiki-from-notion',
    ]);
    expect(new Set(BLOG_ARTICLES.map((a) => a.slug)).size).toBe(BLOG_ARTICLES.length);
  });

  it.each(BLOG_ARTICLES.map((a) => [a.slug, a] as const))('%s is complete', (_slug, a) => {
    expect(a.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(a.description.length).toBeLessThanOrEqual(160);
    expect(a.description.length).toBeGreaterThan(70);
    for (const day of [a.published, a.updated, a.reviewBy]) expect(day).toMatch(ISO);
    expect(a.updated >= a.published).toBe(true);
    expect(a.reviewBy > a.updated).toBe(true);
    expect(BLOG_TOPICS.map((t) => t.id)).toContain(a.topic);
    expect(a.searchTerm.length).toBeGreaterThan(5);
    expect(a.sections.length).toBeGreaterThanOrEqual(3);
    expect(a.faq.length).toBeGreaterThanOrEqual(3);
    // The call to open its board stands somewhere in the words.
    expect(a.sections.some((s) => s.blocks.some((b) => b.kind === 'try'))).toBe(true);
    // Section anchors are unique, and none is a fixed one the page adds.
    const ids = a.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('short-answer');
    expect(ids).not.toContain('questions');
    for (const slug of a.related) expect(articleBySlug(slug), slug).toBeTruthy();
    expect(readNext(a)).toHaveLength(3);
    expect(readNext(a).map((n) => n.slug)).not.toContain(a.slug);
  });

  it.each(BLOG_ARTICLES.map((a) => [a.slug, a] as const))(
    '%s is a full guide, not a thin one, and its read time is its words’',
    (_slug, a) => {
      const words = articleWords(a).split(/\s+/).filter(Boolean).length;
      expect(words).toBeGreaterThan(700);
      expect(readMinutes(a)).toBe(Math.round(words / 220));
    },
  );

  it('writes no em dash anywhere', () => {
    expect(JSON.stringify([BLOG_ARTICLES, BLOG_TOPICS])).not.toContain('\u2014');
  });

  it('leaves no link unfilled, as a template in plain quotes would', () => {
    for (const a of BLOG_ARTICLES) expect(JSON.stringify(a), a.slug).not.toContain('${');
  });

  it('links each guide to the others, through Read Next', () => {
    const reached = new Set(BLOG_ARTICLES.flatMap((a) => readNext(a).map((n) => n.slug)));
    expect([...reached].sort()).toEqual(BLOG_ARTICLES.map((a) => a.slug).sort());
  });
});

// A help link's host: a one-app article on that app's own address, an article two or more apps share here
// (liveworkspace/docs/specs/017-help/help-centre.md "Addresses").
const HOSTS: Record<string, string> = {
  'www.livediagram.app': 'livediagram',
  'www.liveplanner.app': 'liveplanner',
  'www.livedocuments.app': 'livedocuments',
  'www.livedesign.app': 'livedesign',
  'www.livehuddle.app': 'livehuddle',
  'www.liveknowledge.app': 'liveknowledge',
};

const helpLinks = [
  ...new Set(BLOG_ARTICLES.flatMap(linksOf).filter((href) => href.includes('/help/'))),
];

describe('the guides’ help links', () => {
  it('cites the help behind its claims', () => {
    for (const a of BLOG_ARTICLES)
      expect(linksOf(a).filter((href) => href.includes('/help/')).length, a.slug).toBeGreaterThan(
        3,
      );
  });

  it.each(helpLinks)('%s is a help article its host serves', (href) => {
    const url = new URL(href, 'https://www.liveworkspace.app');
    expect(url.pathname).toMatch(/^\/help\/.+\/$/);
    const path = url.pathname.replace(/^\/help\//, '').replace(/\/$/, '');
    const file = new URL(`${path}/page.mdx`, HELP_APP);
    expect(existsSync(file), `${href} has no article`).toBe(true);
    expect(readFileSync(file, 'utf8')).toContain('<ArticleLayout');
    const article = allArticles.find((a) => `${a.categorySlug}/${a.slug}` === path);
    expect(article, `${href} is in no app's help`).toBeTruthy();
    const apps: readonly string[] = article!.apps;
    const app = HOSTS[url.host];
    if (app) expect(apps, `${href} is not in ${app}'s help`).toContain(app);
    else {
      expect(url.host).toBe('www.liveworkspace.app');
      expect(apps.length, `${href} is one app's: link it on that app's address`).toBeGreaterThan(1);
    }
  });
});

describe('the guides’ pictures', () => {
  it.each(BLOG_ARTICLES.map((a) => [a.slug, a.picture] as const))(
    '%s has its still, light enough to load',
    (_slug, picture) => {
      expect(picture.alt.length).toBeGreaterThan(40);
      if (picture.kind !== 'shot') return;
      const file = new URL(`../../public/blog/${picture.src}`, import.meta.url);
      expect(existsSync(file), picture.src).toBe(true);
      expect(statSync(file).size).toBeLessThan(40_000);
    },
  );
});

describe('the guides’ before and after pictures', () => {
  const pairs = BLOG_ARTICLES.flatMap((a) =>
    a.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === 'compare' ? [b] : []))),
  );

  it.each(pairs.flatMap((p) => [p.before, p.after]).map((shot) => [shot.src, shot] as const))(
    '%s is there, light, and says what it shows',
    (_src, shot) => {
      const file = new URL(`../../public/blog/${shot.src}`, import.meta.url);
      expect(existsSync(file), shot.src).toBe(true);
      expect(statSync(file).size).toBeLessThan(40_000);
      expect(shot.alt.length).toBeGreaterThan(40);
    },
  );
});

describe('the guides’ template links', () => {
  const KINDS: Record<string, (kind: string) => boolean> = {
    'www.livediagram.app': livediagramKind,
    'www.liveplanner.app': liveplannerKind,
    'www.livedocuments.app': livedocumentsKind,
    'www.livedesign.app': livedesignKind,
    'www.livehuddle.app': livehuddleKind,
    'www.liveknowledge.app': liveknowledgeKind,
  };
  const links = [
    ...new Set(BLOG_ARTICLES.flatMap(linksOf).filter((href) => href.includes('/new?template='))),
  ];

  it.each(links)('%s opens a template the app has', (href) => {
    const url = new URL(href);
    const isKind = KINDS[url.host];
    expect(isKind, `no template list for ${url.host}`).toBeTruthy();
    expect(isKind!(url.searchParams.get('template') ?? '')).toBe(true);
  });

  it('opens the retrospective’s board as a template, with no sign-in', () => {
    const retro = articleBySlug('sprint-retrospective')!;
    expect(retro.try.href).toBe('https://www.livediagram.app/new?template=retrospective');
    expect(livediagramKind('retrospective')).toBe(true);
  });
});
