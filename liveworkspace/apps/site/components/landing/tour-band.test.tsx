import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TourBand, TourLink } from './TourBand';

// liveworkspace/docs/specs/010-site/site.md "The front door" and docs/specs/006-media/tours.md "In each hero".
describe('the tour on the front door', () => {
  it('links from the promises row down to the band', () => {
    expect(renderToStaticMarkup(<TourLink />)).toMatch(
      /href="#tour"[^>]*>.*See it in five minutes/s,
    );
  });

  it('plays from its poster, and from each chapter at that chapter', () => {
    const html = renderToStaticMarkup(<TourBand />);
    expect(html).toContain('id="tour"');
    expect(html).toMatch(/aria-label="Watch the liveworkspace tour, 4:53"/);
    expect(html).toMatch(
      /aria-label="Watch the liveworkspace tour, 4:53, from 0:47"[^>]*>.*livedocuments/s,
    );
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(14);
    expect(html).toMatch(/<img [^>]*src="\/tour-poster\.webp"[^>]*loading="lazy"/);
  });

  // Work Tracker 1688: the band follows the theme, the light poster in light and the dark one in dark.
  it('follows the theme, with a light poster for the light theme', () => {
    const html = renderToStaticMarkup(<TourBand />);
    expect(html).toMatch(/id="tour"[^>]*class="[^"]*bg-slate-50 [^"]*dark:bg-slate-950/);
    expect(html).toMatch(/<img [^>]*src="\/tour-poster-light\.webp"[^>]*class="[^"]*dark:hidden/);
    expect(html).toMatch(/<img [^>]*src="\/tour-poster\.webp"[^>]*class="[^"]*hidden dark:block/);
  });

  // Work Tracker 1690: the tour in words, in the page, with its structured data.
  it('holds the tour in words, closed, and its VideoObject', () => {
    const html = renderToStaticMarkup(<TourBand />);
    expect(html).toMatch(/<details[^>]*>.*Read the tour: what the 4:53 video shows/s);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain('Work flows between them');
    expect(html).toContain('[Music: &quot;Adventure Epic&quot; by atlasaudio]');
    expect(html).toContain('application/ld+json');
    expect(html).toMatch(/application\/ld\+json[^>]*>[^<]*"VideoObject"/);
  });
});
