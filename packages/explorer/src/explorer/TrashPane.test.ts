import { describe, expect, it } from 'vitest';
import {
  daysLeftLabel,
  keptForLabel,
  leavingSoon,
  soonWindow,
  staySpan,
  TRASH_LINE,
  TRASH_OFFER_TITLE,
  trashCountLabel,
  trashEmptyLine,
  trashKeepDays,
  trashOfferLine,
  trashSoonCount,
  trashSpace,
  trashTitle,
} from './trash-days';

const names: Record<string, string> = { t2: 'Team 2' };
const teamName = (id: string | null) => (id ? (names[id] ?? null) : null);
const DAY = 24 * 60 * 60 * 1000;

describe('trashSpace', () => {
  it('names My Work’s Trash, and a team’s by its name', () => {
    expect(trashSpace(null, teamName)).toEqual({ key: 'mine', title: 'My Work' });
    expect(trashSpace('t2', teamName)).toEqual({ key: 'team:t2', title: 'Team 2' });
  });

  it('says Team for a team whose name is not known yet', () => {
    expect(trashSpace('t9', teamName)).toEqual({ key: 'team:t9', title: 'Team' });
  });
});

describe('the list’s header', () => {
  it('counts what the Trash holds, and marks a count with more pages waiting', () => {
    expect(trashCountLabel(1, false)).toBe('1 item');
    expect(trashCountLabel(4, false)).toBe('4 items');
    expect(trashCountLabel(1, true)).toBe('1+ items');
  });

  it('counts what is leaving soon', () => {
    const now = 100 * DAY;
    expect(trashSoonCount([{ trashedAt: now - 25 * DAY }, { trashedAt: now - DAY }], now)).toBe(1);
  });
});

// Work Tracker 1582: how long is the space's owner's tier's.
describe('the Trash by plan', () => {
  const now = 100 * DAY;

  it('counts each row to its own purge date, and to 30 days without one', () => {
    expect(daysLeftLabel(now, now, now + 7 * DAY)).toBe('7 days left');
    expect(daysLeftLabel(now - DAY, now, null)).toBe('29 days left');
    expect(daysLeftLabel(now - 8 * DAY, now, now - DAY)).toBe('Removed at the next clean-up');
  });

  it('fills a meter against the stay the item was given', () => {
    expect(staySpan({ trashedAt: now, purgeAt: now + 7 * DAY }, now)).toBe(7);
    expect(staySpan({ trashedAt: now, purgeAt: null }, now)).toBe(30);
  });

  it('keeps 7 days on Free and 30 on Pro, the newest item’s stay while it is not known', () => {
    expect(trashKeepDays('free', [], now)).toBe(7);
    expect(trashKeepDays('pro', [], now)).toBe(30);
    // With nothing to go by, it says what each plan keeps rather than guessing.
    expect(trashKeepDays(null, [], now)).toBeNull();
    const items = [
      { trashedAt: now - 9 * DAY, purgeAt: null },
      { trashedAt: now - DAY, purgeAt: now + 6 * DAY },
    ];
    expect(trashKeepDays(null, items, now)).toBe(7);
  });

  it('says the days in the box, and what Pro changes about them', () => {
    expect(keptForLabel(7)).toBe('Kept for 7 days');
    expect(trashTitle(7)).toBe('Kept for 7 Days');
    expect(trashTitle(null)).toBe('Kept for 7 days on Free, 30 on Pro');
    expect(TRASH_LINE).toBe('Then removed for good. Restoring an item puts it back where it was.');
    expect(TRASH_OFFER_TITLE).toBe('30 Days With Pro');
    expect(trashOfferLine(false)).toBe('What’s in here now gets the longer stay too.');
    expect(trashOfferLine(true)).toBe('Three more weeks to change your mind.');
    expect(trashEmptyLine(7)).toBe(
      'Delete an item and it waits here for 7 days, so you can restore it.',
    );
  });

  it('does not count a Free item with days to spare as leaving soon', () => {
    expect(trashSoonCount([{ trashedAt: now, purgeAt: now + 7 * DAY }], now)).toBe(0);
  });

  it('counts the last quarter of a stay as leaving soon: 2 of Free’s 7 days, 7 of Pro’s 30', () => {
    expect(soonWindow(7)).toBe(2);
    expect(soonWindow(30)).toBe(7);
    expect(soonWindow(1)).toBe(1);
    const free = (left: number) => ({
      trashedAt: now - (7 - left) * DAY,
      purgeAt: now + left * DAY,
    });
    expect(leavingSoon(free(3), now)).toBe(false);
    expect(leavingSoon(free(2), now)).toBe(true);
    const pro = (left: number) => ({ trashedAt: now - (30 - left) * DAY, purgeAt: null });
    expect(leavingSoon(pro(8), now)).toBe(false);
    expect(leavingSoon(pro(7), now)).toBe(true);
  });
});
