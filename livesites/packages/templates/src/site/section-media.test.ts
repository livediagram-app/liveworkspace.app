// The Media sections' layouts (docs/specs/030-site/video-and-embeds.md "Layouts"): eight for a video and eight for an
// embed, and a swap between any two of a kind keeps the film or embed, its settings and every word.
import { renderSectionHtml, type SiteEmbed, type SiteSection } from '@livesites/design/site';
import { describe, expect, it } from 'vitest';
import { blankSite } from './site-template';
import { extractContent } from './section-content';
import { buildSection, swapLayout, variantsOf } from './section-library';

const video = { url: 'https://vimeo.com/76979871', title: 'The Trailer', length: 134, start: 5 };
const embed: SiteEmbed = {
  kind: 'file',
  app: 'liveplanner',
  itemId: 'plan-1',
  code: 'SITECODE',
  title: 'Launch Plan',
  load: 'press',
};
const section = (kind: 'video' | 'embed', id: string): SiteSection => ({
  ...buildSection(id, {
    heading: 'My heading',
    body: 'My words',
    buttons: [{ text: 'Mine' }],
    image: { media: kind, art: 'sun', ...(kind === 'video' ? { video } : { embed }) },
  }),
  pageId: 'p',
});
const shownMedia = (s: SiteSection) => renderSectionHtml(blankSite(), s, { editor: false });

describe('the Media layouts', () => {
  it('are eight of each', () => {
    expect(variantsOf('video').map((v) => v.label)).toEqual([
      'Stage',
      'Beside Words',
      'Accent Panel',
      'Chapters',
      'Full Bleed',
      'Tall Clips',
      'Playlist',
      'Episodes',
    ]);
    expect(variantsOf('embed').map((v) => v.label)).toEqual([
      'Full Width',
      'Beside Words',
      'Browser Window',
      'Accent Panel',
      'Tabs',
      'Cover',
      'File Shelf',
      'Reading Column',
    ]);
  });

  for (const kind of ['video', 'embed'] as const) {
    const ids = variantsOf(kind).map((v) => v.id);
    for (const from of ids)
      it(`${from} keeps the ${kind} and words into every other, and back`, () => {
        // Made in the first layout and moved here, so what this one has no room for is kept in it.
        const start = swapLayout(section(kind, ids[0]!), from)!;
        const first = kind === 'video' ? 'vimeo.com/76979871' : 'Launch Plan';
        for (const to of ids.filter((x) => x !== from)) {
          const there = swapLayout(start, to)!;
          const back = swapLayout(there, from)!;
          for (const s of [there, back]) {
            const c = extractContent(s.root);
            expect(c.heading, `${from} to ${to}`).toBe('My heading');
            expect(c.body).toBe('My words');
            expect(c.buttons?.[0]?.text).toBe('Mine');
            // Shown, not only kept.
            expect(
              JSON.stringify(s.root).includes(kind === 'video' ? 'The Trailer' : 'SITECODE'),
              `${from} to ${to}`,
            ).toBe(true);
          }
          if (kind === 'video') expect(shownMedia(there), `${from} to ${to}`).toContain(first);
        }
      });
  }

  it('gives a chapter a press that plays from there', () => {
    const s: SiteSection = {
      ...buildSection('video.chapters', {
        image: { media: 'video', video },
        items: [{ meta: '1:05', title: 'Walls going up' }],
      }),
      pageId: 'p',
    };
    const html = shownMedia(s);
    expect(html).toContain('aria-label="Play from 1:05, Walls going up"');
    expect(html).toContain('https://vimeo.com/76979871#t=65s');
  });

  it('keeps tabs and a playlist’s list for the script, and each item in turn without it', () => {
    expect(shownMedia({ ...buildSection('embed.tabs'), pageId: 'p' })).toContain('data-tabs');
    expect(shownMedia({ ...buildSection('video.playlist'), pageId: 'p' })).toContain('data-list');
    expect(
      renderSectionHtml(
        blankSite(),
        { ...buildSection('embed.tabs'), pageId: 'p' },
        { editor: true },
      ),
    ).not.toContain('data-tabs');
  });
});
