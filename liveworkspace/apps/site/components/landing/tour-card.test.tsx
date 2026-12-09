import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HubArt } from './HubArt';
import { PhoneTourCard } from './TourCard';

// liveworkspace/docs/specs/010-site/site.md "The front door" and docs/specs/006-media/tours.md "In each hero".
describe('the tour on the front door', () => {
  it('sits in the hub as a card that opens the player, its poster lazy', () => {
    const html = renderToStaticMarkup(<HubArt />);
    expect(html).toMatch(
      /<button[^>]*aria-haspopup="dialog"[^>]*aria-label="Watch the liveworkspace tour, 1:57"/,
    );
    expect(html).toContain('Watch the tour');
    expect(html).toMatch(/<img [^>]*src="\/tour-poster\.webp"[^>]*loading="lazy"/);
  });

  it('runs the full width above the app grid on a phone only', () => {
    const html = renderToStaticMarkup(<PhoneTourCard />);
    expect(html).toMatch(/<button[^>]*class="[^"]*sm:hidden/);
    expect(html).toContain('1:57');
  });
});
