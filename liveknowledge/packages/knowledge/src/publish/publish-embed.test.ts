// An embedded file's card on the public site (docs/specs/030-knowledgebase/publishing.md "Embedded files on the public
// site"; blueprint P42).
import { describe, expect, it } from 'vitest';
import { publishedEmbedHtml, publishedEmbedWords, type PublishedEmbed } from './publish-embed';

const base: PublishedEmbed = {
  app: 'livedesign',
  name: 'Brand <kit> & "more"',
  poster: 'data:image/png;base64,QUJD',
  shown: true,
  href: 'https://www.livedesign.app/design/d1?x="y"',
  width: 820.4,
  height: 615.6,
  idPrefix: 'emb1-',
};

describe('publishedEmbedHtml', () => {
  it('draws the mark in both appearances, the escaped name, the whole picture and Open', () => {
    const html = publishedEmbedHtml(base);
    expect(html).toContain('class="embed-mark mark-light"');
    expect(html).toContain('class="embed-mark mark-dark"');
    expect(html).toContain('id="emb1-l-');
    expect(html).toContain('id="emb1-d-');
    // A mark of its own colours: no page-wide style block.
    expect(html).not.toContain('<style>');
    expect(html).toContain(
      '<span class="embed-name">Brand &lt;kit&gt; &amp; &quot;more&quot;</span>',
    );
    expect(html).toContain(
      '<img class="embed-picture embed-poster" src="data:image/png;base64,QUJD" alt="Brand &lt;kit&gt; &amp; &quot;more&quot;" width="820" height="616"',
    );
    expect(html).toContain(
      '<a class="embed-open" href="https://www.livedesign.app/design/d1?x=&quot;y&quot;" target="_blank" rel="noopener noreferrer">Open in livedesign',
    );
    expect(html).not.toContain('embed-note');
  });

  it("draws the file's vector preview in the visitor's appearance, before the poster", () => {
    const html = publishedEmbedHtml({
      ...base,
      picture: { light: '/kb/s/media/ep-1-light-d"1', dark: '/kb/s/media/ep-1-dark-d1' },
    });
    expect(html).toContain(
      '<picture><source media="(prefers-color-scheme: dark)" srcset="/kb/s/media/ep-1-dark-d1"><img class="embed-picture embed-vector" src="/kb/s/media/ep-1-light-d&quot;1"',
    );
    expect(html).not.toContain('data:image');
    // No dark half: the light one for everyone.
    const light = publishedEmbedHtml({ ...base, picture: { light: '/l', dark: null } });
    expect(light).toContain('<picture><img class="embed-picture embed-vector" src="/l"');
  });

  it('says why there is no picture: not in the hands of the knowledgebase, or none kept', () => {
    const hidden = publishedEmbedHtml({ ...base, poster: null, shown: false });
    expect(hidden).toContain(`<p>${publishedEmbedWords.hidden('livedesign')}</p>`);
    expect(hidden).toContain('Only people with access can see this design.');
    expect(hidden).toContain('style="aspect-ratio:820 / 616"');
    expect(hidden).not.toContain('<img');
    expect(hidden).toContain('class="embed-note-icon"');
    const none = publishedEmbedHtml({ ...base, poster: null });
    expect(none).toContain('A livedesign file, shown live to people with access.');
    expect(none).not.toContain('embed-note-icon');
  });

  it('names an untitled file by its kind, for every app', () => {
    const words = (
      ['livediagram', 'liveplanner', 'livedocuments', 'livedesign', 'liveknowledge'] as const
    ).map(
      (app) => publishedEmbedHtml({ ...base, app, name: '  ' }).match(/embed-name">([^<]+)</)![1],
    );
    expect(words).toEqual([
      'Untitled diagram',
      'Untitled plan',
      'Untitled document',
      'Untitled design',
      'Untitled knowledgebase',
    ]);
    expect(publishedEmbedHtml({ ...base, name: undefined, width: 0, height: -1 })).toContain(
      'width="1" height="1"',
    );
  });
});
