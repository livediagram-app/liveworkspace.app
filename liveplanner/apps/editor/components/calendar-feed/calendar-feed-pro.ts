// Calendar feeds are Pro's (docs/specs/026-plan/calendar-feed.md "Tiers", "What the dialog shows"): the words the
// dialog's Pro panel says, and the refusal the api answers a Make with on a tier without them. The api decides; all of
// this only shows what it said. Pure.

import type { CalendarFeedNeedsPro } from '@liveplanner/api-schema';
import { firstTierWith, TIER_NAMES } from '@liveworkspace/subscription';
import type { TierVoice } from '@/components/tier/plan-tier';

/** The tier calendar feeds come with: "Pro". */
const WITH = TIER_NAMES[firstTierWith('calendarFeeds')];

/** The panel's words: the sentence everyone reads, and the offer for someone who may upgrade the owner. A feed that
 *  exists (`paused`) says what its link answers now and that nothing is lost. */
export function calendarFeedProWords(
  paused: boolean,
  voice: TierVoice,
  myWork = false,
): { sentence: string; offer: string } {
  const sentence = paused
    ? `Subscribe to Calendar comes with ${WITH}, so calendars using this link show no cards for now. Nothing is deleted: it comes back as it was with ${WITH}.`
    : `Subscribe to Calendar comes with ${WITH}.`;
  const what = myWork ? 'your cards' : 'this plan’s dates';
  const offer = voice.offer ? `${voice.offer.name} keeps ${what} in your calendar.` : '';
  return { sentence, offer };
}

/** The api's refusal of a Make (or a Reset Link) on a tier without calendar feeds: whose tier it is, for the offer. */
export class CalendarFeedNeedsProError extends Error {
  readonly owner: string | null;
  readonly guest: boolean;
  constructor(body: Partial<CalendarFeedNeedsPro>) {
    super('calendar_feed_needs_pro');
    this.name = 'CalendarFeedNeedsProError';
    this.owner = typeof body.owner === 'string' ? body.owner : null;
    this.guest = body.guest === true;
  }
}

/** The refusal a 403 holds, or null when it is another one. */
export async function needsProOf(res: Response): Promise<CalendarFeedNeedsProError | null> {
  if (res.status !== 403) return null;
  try {
    const body = (await res.clone().json()) as Partial<CalendarFeedNeedsPro>;
    return body.error === 'calendar_feed_needs_pro' ? new CalendarFeedNeedsProError(body) : null;
  } catch {
    return null;
  }
}
