import { describe, expect, it } from 'vitest';
import * as people from './livepeople';

const pathOf = (a: { categorySlug: string; slug: string }) => `${a.categorySlug}/${a.slug}`;
const shown = new Set(people.articles.map(pathOf));

// What a person's file does not have (livepeople/docs/specs/013-workspace/{sharing,privacy}.md): no guests, no public
// link, embed or Community post, no canvas or tabs, and no AI that reads it.
const CUT = [
  'getting-started/guest-vs-account',
  'account-and-data/guest-identity',
  'account-and-data/ai-keys',
  'collaboration/sharing/share-link-expiry',
  'collaboration/sharing/share-passwords',
  'collaboration/sharing/one-tab',
  'collaboration/sharing/embeds',
  'collaboration/sharing/community',
  'collaboration/sharing/finding-community-documents',
  'privacy-and-security/share-link-security',
  'tools/ask-ai',
];

// livepeople's own help scope (livepeople/docs/specs/018-help/help.md).
describe('livepeople’s help slice', () => {
  it('holds only articles that apply to livepeople', () => {
    expect(people.articles.length).toBeGreaterThan(90);
    expect(people.articles.filter((a) => !a.apps.includes('livepeople'))).toEqual([]);
  });

  it('leaves out what a person’s file does not have', () => {
    expect(CUT.filter((p) => shown.has(p))).toEqual([]);
    const cut = ['canvas', 'palette', 'selection-modes', 'pages', 'tabs', 'tips-and-tricks'];
    expect(people.categories.filter((c) => cut.includes(c.slug))).toEqual([]);
  });

  it('shares the platform’s guides rather than keeping copies', () => {
    for (const path of [
      'collaboration/sharing',
      'collaboration/teams',
      'account-and-data/google-drive',
      'account-and-data/trash',
      'account-and-data/connect-ai-mcp',
      'explorer/explorer-page',
      'explorer/activity',
      'privacy-and-security/offline-mode',
      'search-panel/the-search-panel',
      'tools/automations',
      'developers/cli',
    ])
      expect(people.articles.find((a) => pathOf(a) === path)?.apps.length, path).toBeGreaterThan(5);
  });

  it('leads its guides with People, Catchups and Reviews', () => {
    expect(people.featureCategories.slice(0, 3).map((c) => c.slug)).toEqual([
      'people',
      'catchups',
      'reviews',
    ]);
    expect(people.getCategoryGroups('catchups').map((g) => g.group)).toEqual([
      'The Catchup',
      'Following Up',
      'Keeping in Touch',
    ]);
  });

  it('finds an article by the words people use for it', () => {
    for (const [words, slug] of [
      ['one-to-one', 'log-a-catchup'],
      ['overdue', 'person-actions'],
      ['appraisal', 'start-a-review'],
      ['gdpr', 'records-about-people'],
      ['probation', 'start-a-review'],
      ['nudge', 'rhythm-and-nudges'],
    ])
      expect(
        people
          .searchArticles(words!)
          .slice(0, 5)
          .map((a) => a.slug),
        words,
      ).toContain(slug);
  });
});
