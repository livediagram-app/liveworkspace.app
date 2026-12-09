import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TourBand, TourLink } from './TourBand';

// liveworkspace/docs/specs/010-site/site.md "The front door" and docs/specs/006-media/tours.md "In each hero".
describe('the tour on the front door', () => {
  it('links from under the promises down to the band', () => {
    expect(renderToStaticMarkup(<TourLink />)).toMatch(
      /href="#tour"[^>]*>.*See it in two minutes/s,
    );
  });

  it('plays from its poster, and from each chapter at that chapter', () => {
    const html = renderToStaticMarkup(<TourBand />);
    expect(html).toContain('id="tour"');
    expect(html).toMatch(/aria-label="Watch the liveworkspace tour, 1:57"/);
    expect(html).toMatch(
      /aria-label="Watch the liveworkspace tour, 1:57, from 0:17"[^>]*>.*Start a Project/s,
    );
    expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(9);
    expect(html).toMatch(/<img [^>]*src="\/tour-poster\.webp"[^>]*loading="lazy"/);
  });
});
