// The build's input around the fixture site, for the tests.
import type { Site } from '@livesites/design/site';
import type { BuildInput } from '../types';
import { fixtureRenderer } from './fixture-renderer';
import { bakerySite, CARD_SRC, HERO_SRC } from './fixture-site';

export function bakeryInput(
  overrides: Partial<BuildInput> = {},
  site: Site = bakerySite(),
): BuildInput {
  return {
    site,
    siteId: 'site-1',
    builtAt: '2026-12-20T10:00:00.000Z',
    origin: 'https://harbour-and-hearth.livesites.app',
    free: true,
    badge: true,
    render: fixtureRenderer,
    assets: {
      images: {
        [HERO_SRC]: {
          sha: 'a'.repeat(64),
          width: 2400,
          height: 1600,
          contentType: 'image/jpeg',
          bytes: 1_800_000,
        },
        [CARD_SRC]: {
          sha: 'b'.repeat(64),
          width: 900,
          height: 900,
          contentType: 'image/png',
          bytes: 420_000,
        },
      },
      fonts: [
        {
          family: 'Fraunces',
          weight: 400,
          style: 'normal',
          sha: 'c'.repeat(64),
          unicodeRange: 'U+0000-00FF',
          bytes: 38_000,
        },
        {
          family: 'Inter',
          weight: 400,
          style: 'normal',
          sha: 'd'.repeat(64),
          unicodeRange: 'U+0000-00FF',
          bytes: 24_000,
        },
      ],
    },
    ...overrides,
  };
}
