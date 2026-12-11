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
});
