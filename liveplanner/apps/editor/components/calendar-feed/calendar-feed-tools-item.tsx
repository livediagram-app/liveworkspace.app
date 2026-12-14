'use client';

// Subscribe to Calendar in the footer's Tools menu, in Collaborate (docs/specs/026-plan/calendar-feed.md "Where it
// lives"; liveworkspace/docs/specs/004-index/footer-tools-menu.md): there only with the door CalendarFeedHost sets for
// someone who may have a feed; it names the whole plan, whichever tab is open. With Pro on and the owner's tier
// without calendar feeds, its icon wears the Pro mark and its line says "Part of Pro." ("Tiers").
import { lucideGlyph } from '@liveplanner/ui';
import { ProBadge } from '@liveworkspace/subscription-ui';
import { lucideCalendarClock } from '@liveworkspace/icons/lucide';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { useCalendarFeedDoor } from './CalendarFeedContext';

const CalendarFeedIcon = lucideGlyph(lucideCalendarClock, 16);

export function useCalendarFeedToolsItem(): ChromeToolsItem | null {
  const door = useCalendarFeedDoor();
  if (!door) return null;
  return {
    id: 'calendar-feed',
    group: 'collaborate',
    label: 'Subscribe to Calendar',
    shortLabel: 'Calendar',
    description: door.pro
      ? 'The plan’s dates in your own calendar. Part of Pro.'
      : 'The plan’s dates in your own calendar.',
    icon: <CalendarFeedIcon />,
    ...(door.pro ? { aside: <ProBadge form="mark" size="sm" round decorative /> } : {}),
    // Its dialog opens inside Tools (footer-tools-menu.md "Opening a tool inside Tools").
    inPlace: true,
    ...(door.badges ? { badges: door.badges } : {}),
    onSelect: () => door.open(),
  };
}
