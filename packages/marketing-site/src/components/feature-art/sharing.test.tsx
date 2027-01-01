import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createPill } from './canvas-parts';
import { createSharingArt, ShareLinksArt, skySharingArt, TeamsArt } from './sharing';

const WORDS = {
  host: 'livetest.app',
  you: '#123456',
  participantsCan: 'Can add',
  shelf: '12 tests',
};

const textOf = (markup: string) => markup.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

describe('the sharing cards', () => {
  it('draws a pass for each kind of link at the product’s address, in its own words', () => {
    const { ShareLinksArt: Links } = skySharingArt({ ...WORDS, viewers: true });
    const text = textOf(renderToStaticMarkup(<Links />));
    for (const pass of [
      '|Editors|livetest.app/d/9fk2|Can edit|',
      '|Participants|livetest.app/d/m3wd|Can add|',
      '|Viewers|livetest.app/d/qp7x|Can view|',
    ])
      expect(text).toContain(pass);
  });

  it('draws a shorter card without viewers where no link is view-only', () => {
    const { ShareLinksArt: Links } = skySharingArt({ ...WORDS, viewers: false });
    const markup = renderToStaticMarkup(<Links />);
    expect(markup).not.toContain('Viewers');
    expect(markup).toContain('width="220" height="64"');
  });

  it('wears the product’s hue, its pill and its avatar', () => {
    const {
      TeamsArt: Teams,
      ExpiryArt,
      RevokeArt,
    } = createSharingArt({
      ...WORDS,
      viewers: true,
      accent: {
        tone: 'own',
        glyph: 'own-glyph',
        folder: 'own-folder',
        track: 'own-track',
        ring: 'own-ring',
        ink: 'own-ink',
        solid: 'own-solid',
      },
      Avatar: ({ initials }) => <text>{`(${initials})`}</text>,
      Pill: createPill({ own: { face: 'own-face', ink: 'own-pill-ink' } }),
    });
    const teams = renderToStaticMarkup(<Teams />);
    for (const own of ['own-glyph', 'own-folder', 'own-face', '(TM)', '12 tests'])
      expect(teams).toContain(own);
    const expiry = renderToStaticMarkup(<ExpiryArt />);
    for (const own of ['own-track', 'fa-a-drain own-ring', 'own-ink', '#123456'])
      expect(expiry).toContain(own);
    const revoke = renderToStaticMarkup(<RevokeArt />);
    expect(revoke).toContain('own-solid');
    expect(textOf(revoke).split('livetest.app/d/9fk2')).toHaveLength(3);
  });

  it('draws the links and teams livedesign and livesites share', () => {
    expect(renderToStaticMarkup(<ShareLinksArt host="livetest.app" />)).toContain('Viewers');
    expect(renderToStaticMarkup(<TeamsArt items="designs" />)).toContain('12 designs');
  });
});
