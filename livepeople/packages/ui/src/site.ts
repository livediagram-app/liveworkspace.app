import { PUBLIC_REPO_URL } from '@liveworkspace/sites/security';
import type { Metadata, Viewport } from 'next';

// What every page says livepeople is, in one place (livepeople/docs/specs/019-marketing/marketing-site.md).

export const SITE_URL = 'https://www.livepeople.app';
export const SITE_ID = 'livepeople.app' as const;
export const SITE_NAME = 'livepeople';

export const SITE_TITLE = 'livepeople: A private file for each person you work with';
export const SITE_DESCRIPTION =
  'Keep every catchup, note on performance, meeting and comment about someone on one private timeline, with the actions you agreed and an optional review.';
// Lower case: it follows "livepeople: " or starts a sentence through sentencePitch.
export const SITE_PITCH = 'a private file for each person you work with';
export const sentencePitch = () => `${SITE_PITCH[0]!.toUpperCase()}${SITE_PITCH.slice(1)}.`;

export const REPO_URL = PUBLIC_REPO_URL;

// Literal origin-root addresses: the router sends them to the worker that serves them.
export const BRAND_ICONS: NonNullable<Metadata['icons']> = {
  icon: [
    { url: '/icon.svg', type: 'image/svg+xml' },
    { url: '/livepeople-icon-256.png', type: 'image/png', sizes: '256x256' },
  ],
  apple: '/apple-icon',
};

export const PUBLIC_VIEWPORT: Viewport = { themeColor: '#f5c518', colorScheme: 'light dark' };

// Every page paints its own dark appearance, so the Dark Reader extension stands down on sight of this.
export const DARK_READER_LOCK = { 'darkreader-lock': 'true' } as const;
