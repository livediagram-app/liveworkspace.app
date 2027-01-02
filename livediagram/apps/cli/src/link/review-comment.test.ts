import { describe, expect, it } from 'vitest';
import { box, tab } from '../testing/review-fixtures';
import { REVIEW_MARKER } from './constants';
import { documentLink, reviewCommentText, type TabPictures } from './review-comment';
import type { DocumentReview, TabReview } from './review-diff';

// The pull request comment (docs/specs/027-repositories/blueprints/link-review.md "The comment", RL48).

const tabReview = (name: string, over: Partial<TabReview> = {}): TabReview => ({
  tabId: name,
  name,
  status: 'changed',
  before: tab(name, name, [box('a', 'A', 0)]),
  after: tab(name, name, [box('a', 'B', 0)]),
  added: [],
  changed: ['a'],
  removed: [],
  ...over,
});

const doc = (tabs: TabReview[], over: Partial<DocumentReview> = {}): DocumentReview => ({
  id: 'd1',
  name: 'Shop',
  host: 'https://www.livediagram.app',
  path: 'docs/shop.livediagram.json',
  status: 'changed',
  tabs,
  before: null,
  after: null,
  ...over,
});

const drawn = (tabs: TabReview[], p: TabPictures = { before: 'b.png', after: 'a.png' }) =>
  new Map(tabs.map((t) => [t, p]));

describe('reviewCommentText', () => {
  it('opens with the marker and says so in one line when nothing changed', () => {
    const c = reviewCommentText({ documents: [], pictures: new Map(), skipped: [] });
    expect(c).toEqual({
      text: `${REVIEW_MARKER}\n### Diagram changes\n\nNo diagram changes in this pull request.\n\n`,
      drawn: 0,
      listed: 0,
    });
  });

  it('draws each tab under its document’s link and file, pictures side by side at --image-url', () => {
    const flow = tabReview('Flow');
    const c = reviewCommentText({
      documents: [doc([flow])],
      pictures: drawn([flow]),
      skipped: [],
      imageUrl: 'https://x/pr-1/{file}?raw=true',
    });
    expect(c.text).toBe(
      [
        REVIEW_MARKER,
        '### Diagram changes',
        '',
        '1 tab changed in 1 document. Outlined: green solid is added, amber dashed is changed, red dotted is removed. A changed element is outlined in both pictures.',
        '',
        '#### Shop',
        '',
        '[Open in livediagram](https://www.livediagram.app/document/d1) · `docs/shop.livediagram.json`',
        '',
        '**Flow** · 0 added, 1 changed, 0 removed',
        '',
        '| Before | After |',
        '| --- | --- |',
        '| ![Flow before](https://x/pr-1/b.png?raw=true) | ![Flow after](https://x/pr-1/a.png?raw=true) |',
        '',
        '',
      ].join('\n'),
    );
    expect(c).toMatchObject({ drawn: 1, listed: 0 });
  });

  it('marks new and removed tabs and files, a missing side, and escapes names', () => {
    const added = tabReview('New [one]', {
      status: 'added',
      before: null,
      after: tab('n', 'n', [
        { id: 'i', type: 'image', x: 0, y: 0, width: 10, height: 10 } as never,
      ]),
    });
    const removed = tabReview('Old', { status: 'removed', after: null });
    const c = reviewCommentText({
      documents: [
        doc([added], { status: 'added', name: '*Shop*' }),
        doc([removed], { status: 'removed', id: 'd2', host: 'http://evil.example' }),
      ],
      pictures: new Map([
        [added, { before: null, after: 'n.png' }],
        [removed, { before: 'o.png', after: null }],
      ]),
      skipped: [],
    });
    expect(c.text).toContain('#### \\*Shop\\*');
    expect(c.text).toContain('`docs/shop.livediagram.json` · new file');
    expect(c.text).toContain(
      '**New \\[one\\]** · 0 added, 1 changed, 0 removed · new tab\n\n| Before',
    );
    expect(c.text).toContain('| (none) | ![New one after](n.png) |');
    expect(c.text).toContain('\n\n`docs/shop.livediagram.json` · file removed');
    expect(c.text).toContain('· tab removed');
    expect(c.text).toContain('| ![Old before](o.png) | (none) |');
    expect(c.text).not.toContain('evil');
  });

  it('names the images drawn as placeholders by why, a shared name counted, past three counted', () => {
    const flow = tabReview('Flow');
    const c = reviewCommentText({
      documents: [doc([flow])],
      pictures: drawn([flow], {
        before: 'b.png',
        after: 'a.png',
        placeholders: new Map([
          ['1', { name: 'logo_a.png', why: 'too-large' }],
          ['2', { name: 'icon.png', why: 'unsaved' }],
          ['3', { name: 'icon.png', why: 'unsaved' }],
          ['4', { name: 'B', why: 'unsaved' }],
          ['5', { name: 'C', why: 'unsaved' }],
          ['6', { name: 'D', why: 'unsaved' }],
        ]),
      }),
      skipped: [],
    });
    expect(c.text).toContain(
      [
        'Images drawn as placeholders:',
        '',
        '- logo\\_a.png: too large, over 1 MB',
        '- icon.png ×2, B, C and 1 more: not saved in the repository: set `images = true` under `[mirror]` in livediagram.toml, then run `livediagram sync`',
        '',
        '| Before',
      ].join('\n'),
    );
    const none = reviewCommentText({
      documents: [doc([flow])],
      pictures: drawn([flow], { before: 'b.png', after: 'a.png', placeholders: new Map() }),
      skipped: [],
    });
    expect(none.text).not.toContain('placeholders');
  });

  it('shows one picture when both are the same, and says what changed under it', () => {
    const flow = tabReview('Flow');
    const c = reviewCommentText({
      documents: [doc([flow])],
      pictures: drawn([flow], {
        before: 'a.png',
        after: 'a.png',
        same: true,
        details: ['**Cart**, note: image limit, now file limit'],
      }),
      skipped: [],
      imageUrl: 'https://x/{file}',
    });
    expect(c.text.slice(c.text.indexOf('**Flow**'))).toBe(
      [
        '**Flow** · 0 added, 1 changed, 0 removed',
        '',
        '| Before and after |',
        '| --- |',
        '| ![Flow before and after](https://x/a.png) |',
        '',
        "The picture is the same before and after. What changed doesn't show in it:",
        '',
        '- **Cart**, note: image limit, now file limit',
        '',
        '',
      ].join('\n'),
    );
  });

  it('keeps both pictures of a mixed change, and cuts a long list to how many more', () => {
    const flow = tabReview('Flow');
    const textOf = (n: number) =>
      reviewCommentText({
        documents: [doc([flow])],
        pictures: drawn([flow], {
          before: 'b.png',
          after: 'a.png',
          same: false,
          details: Array.from({ length: n }, (_, i) => `line ${i + 1}`),
        }),
        skipped: [],
      }).text;
    expect(textOf(1)).toContain(
      "| ![Flow before](b.png) | ![Flow after](a.png) |\n\nChanges these pictures don't show:\n\n- line 1\n\n",
    );
    expect(textOf(10)).toMatch(/- line 10\n\n$/);
    expect(textOf(11)).toMatch(/- line 10\n- and 1 more change\n\n$/);
    expect(textOf(42)).toMatch(/- line 10\n- and 32 more changes\n\n$/);
  });

  it('stays under the cap with details counted, listing the tabs that no longer fit', () => {
    const tabs = Array.from({ length: 10 }, (_, i) => tabReview(`Tab ${i}`));
    const c = reviewCommentText({
      documents: [doc(tabs)],
      pictures: drawn(tabs, {
        before: 'a.png',
        after: 'a.png',
        same: true,
        details: Array.from({ length: 10 }, () => 'w'.repeat(200)),
      }),
      skipped: [],
      max: 6000,
    });
    expect(c.text.length).toBeLessThanOrEqual(6000);
    expect(c).toMatchObject({ drawn: 2, listed: 8 });
  });

  it('keeps names, paths and reasons from breaking its layout, mentioning or linking', () => {
    const bad = 'a`|b\n\n# @octocat #1 https://evil.example';
    const safe = 'a\\`\\|b \\# @&#8203;octocat \\#&#8203;1 https:&#8203;//evil.example';
    const [flow, other] = [tabReview(bad), tabReview(bad)];
    const c = reviewCommentText({
      documents: [doc([flow, other], { name: bad, path: 'a\n\n`b`.json' })],
      pictures: drawn([flow]),
      skipped: [{ path: 'x\ny', reason: bad }],
    });
    expect(c.text).toContain(`#### ${safe}\n`);
    expect(c.text).toContain(`**${safe}** · 0 added`);
    expect(c.text).toContain('``a `b`.json``');
    expect(c.text).toContain(
      '| ![a\\`\\|b \\# @octocat \\#1 https://evil.example before](b.png) | ![',
    );
    expect(c.text).toContain(`- ${safe} · ${safe} · 0 added`);
    expect(c.text).toContain(`- \`x y\` (${safe})`);
  });

  it('lists tabs without pictures and files not drawn, and stays under the cap', () => {
    const tabs = Array.from({ length: 30 }, (_, i) => tabReview(`Tab ${i}`));
    const pictured = tabs.slice(0, 10);
    const c = reviewCommentText({
      documents: [doc(tabs)],
      pictures: drawn(pictured),
      skipped: [{ path: 'x.livediagram.json', reason: 'has conflict markers' }],
    });
    expect(c).toMatchObject({ drawn: 10, listed: 20 });
    expect(c.text).toContain(
      '<details><summary>20 more tabs not drawn</summary>\n\n- Shop · Tab 10 · 0 added, 1 changed, 0 removed\n',
    );
    expect(c.text).toContain(
      '\n</details>\n\nNot drawn:\n\n- `x.livediagram.json` (has conflict markers)\n',
    );
    const small = reviewCommentText({
      documents: [doc(tabs)],
      pictures: drawn(pictured),
      skipped: Array.from({ length: 50 }, (_, i) => ({ path: `f${i}`, reason: 'invalid' })),
      max: 1500,
    });
    expect(small.text.length).toBeLessThanOrEqual(1500);
    expect(small.drawn).toBeLessThan(10);
    expect(small.text).toMatch(/- and \d+ more\n/);
    const one = reviewCommentText({
      documents: [doc([tabs[0]!])],
      pictures: new Map(),
      skipped: [],
    });
    expect(one.text).toContain('<summary>1 more tab not drawn</summary>');
  });
});

describe('documentLink', () => {
  it('links an https host, with or without a path, and nothing else', () => {
    expect(documentLink('https://www.livediagram.app', 'a b')).toBe(
      'https://www.livediagram.app/document/a%20b',
    );
    expect(documentLink('https://example.com/diagrams/', 'd')).toBe(
      'https://example.com/diagrams/document/d',
    );
    expect(documentLink('https://example.com/diagrams', 'd')).toBe(
      'https://example.com/diagrams/document/d',
    );
    expect(documentLink('javascript:alert(1)', 'd')).toBeNull();
    expect(documentLink('not a url', 'd')).toBeNull();
  });
});
