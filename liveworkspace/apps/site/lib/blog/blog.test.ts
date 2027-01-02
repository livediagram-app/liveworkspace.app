import { describe, expect, it } from 'vitest';
import {
  BLOG_ARTICLES,
  BLOG_TOPICS,
  articleBySlug,
  articlesForApp,
  articlesForTopic,
  blogAppsIn,
  isBlogApp,
  lastChanged,
  longDate,
  readMinutes,
  readNext,
  topicById,
} from './index';

// The blog's lookups (lib/blog/index.ts): filters, dates and Read Next.
describe('the blog’s lookups', () => {
  it('finds guides by slug, topic and app', () => {
    expect(articleBySlug('process-map')?.title).toBe(
      'How to Make a Process Map, Then Turn It Into a Plan',
    );
    expect(articleBySlug('nope')).toBeUndefined();
    expect(topicById('meetings')?.name).toBe('Better Meetings');
    expect(topicById('nope')).toBeUndefined();
    expect(articlesForApp('livedesign').map((a) => a.slug)).toEqual([
      'website-wireframe',
      'mobile-app-wireframe',
    ]);
    expect(articlesForTopic('ai').map((a) => a.slug)).toEqual([
      'claude-architecture-diagram',
      'connect-claude-to-project-board',
    ]);
    expect(isBlogApp('liveplanner')).toBe(true);
    expect(isBlogApp('liveworkspace')).toBe(false);
  });

  it('lists every app in every environment, the newest too', () => {
    const all = [
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'livehuddle',
      'liveknowledge',
      'livesites',
      'livemanage',
    ];
    for (const env of ['production', 'staging', 'development'])
      expect(blogAppsIn(env), env).toEqual(all);
  });

  it('files every guide under a topic, and every topic and every app but the two newest has a guide', () => {
    // livesites and livemanage have no guides yet, so their filter pages say they are on their way (site.md "The Blog").
    for (const app of blogAppsIn('production').filter(
      (a) => a !== 'livesites' && a !== 'livemanage',
    ))
      expect(articlesForApp(app).length, app).toBeGreaterThan(0);
    for (const topic of BLOG_TOPICS) expect(articlesForTopic(topic.id).length).toBeGreaterThan(0);
  });

  it('dates a list by its newest change, and writes days the same in every locale', () => {
    expect(lastChanged(BLOG_ARTICLES)).toBe('2026-12-31');
    expect(lastChanged([])).toBe('');
    expect(longDate('2026-12-29')).toBe('29 December 2026');
    expect(longDate('2027-01-06')).toBe('6 January 2027');
  });

  it('fills Read Next from the newest guides when a guide picks too few, never itself', () => {
    const [first] = BLOG_ARTICLES;
    const next = readNext({ ...first!, related: ['nope', first!.slug] });
    expect(next.map((a) => a.slug)).toEqual(
      BLOG_ARTICLES.filter((a) => a.slug !== first!.slug)
        .slice(0, 3)
        .map((a) => a.slug),
    );
  });

  it('never reads under a minute', () => {
    const [first] = BLOG_ARTICLES;
    expect(
      readMinutes({ ...first!, answer: '', sections: [], faq: [], title: 'a', lede: 'b' }),
    ).toBe(1);
  });
});
