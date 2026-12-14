// When a pass's time left turns to a warning (Work Tracker 1816): the Share dialog's Passes show an expiring pass's
// countdown calm, as Forever is, until it is close to running out, then amber.

import { SHARE_LINK_EXPIRY_MS, type ShareLink } from '@liveworkspace/index-client';

/** The most of a pass's life the warning covers: its last day. */
const SOON_MAX_MS = 24 * 60 * 60 * 1000;

/**
 * Whether an expiring pass is close to running out: in the last tenth of its life, or its last day, whichever is
 * shorter (a 1-week pass in its last 17 hours, a month's or 6 months' on its last day). Its life is the lifetime it
 * was issued for (Extend starts that again), else the span since it was made. A fresh pass reads calm.
 */
export function passEndingSoon(
  link: Pick<ShareLink, 'expiry' | 'expiresAt' | 'createdAt'>,
  now: number,
): boolean {
  if (link.expiresAt === null) return false;
  const life =
    link.expiry === 'never'
      ? Math.max(0, link.expiresAt - link.createdAt)
      : SHARE_LINK_EXPIRY_MS[link.expiry];
  return link.expiresAt - now <= Math.min(life / 10, SOON_MAX_MS);
}
