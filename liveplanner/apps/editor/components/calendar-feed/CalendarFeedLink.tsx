'use client';

// Subscribe to Calendar's Just made state (docs/specs/026-plan/calendar-feed.md "The dialog"): the link in a read-only
// field with Copy Link, Google Calendar and Apple Calendar, the Outlook line, and the shown-once line. The link lives
// only here, for as long as the dialog is open: the plan (or, for the My Work feed, liveworkspace's index) keeps its
// hash, never the link. `myWork` reports the My Work feed's telemetry types, each a literal for the coverage tests.
import { forwardRef } from 'react';
import { ButtonContent, CopyLinkField, buttonClassName } from '@liveplanner/ui';
import { track } from '@/lib/telemetry';
import { appleCalendarUrl, googleCalendarUrl } from './calendar-feed-links';

const CALENDAR_LINK = buttonClassName({ variant: 'secondary', size: 'xs' });

export const CalendarFeedLink = forwardRef<HTMLButtonElement, { url: string; myWork?: boolean }>(
  function CalendarFeedLink({ url, myWork = false }, copyRef) {
    return (
      <div className="flex flex-col gap-2.5" data-calendar-feed-link="">
        <CopyLinkField
          ref={copyRef}
          value={url}
          linkLabel="Calendar link"
          copiedMessage="Calendar link copied"
          onCopied={() =>
            myWork
              ? track('Plan', 'Copied', 'MyWorkCalendarFeed')
              : track('Plan', 'Copied', 'CalendarFeed')
          }
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-600 dark:text-slate-300">Add it to</span>
          <a
            href={googleCalendarUrl(url)}
            target="_blank"
            rel="noopener noreferrer"
            className={CALENDAR_LINK}
            onClick={() =>
              myWork
                ? track('Plan', 'Shared', 'MyWorkCalendarFeedGoogle')
                : track('Plan', 'Shared', 'CalendarFeedGoogle')
            }
          >
            <ButtonContent>Google Calendar</ButtonContent>
          </a>
          <a
            href={appleCalendarUrl(url)}
            className={CALENDAR_LINK}
            onClick={() =>
              myWork
                ? track('Plan', 'Shared', 'MyWorkCalendarFeedApple')
                : track('Plan', 'Shared', 'CalendarFeedApple')
            }
          >
            <ButtonContent>Apple Calendar</ButtonContent>
          </a>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          In Outlook, choose Add Calendar, then Subscribe from Web, and paste the link.
        </p>
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
          This is the only time the link is shown. Copy it now: if you lose it, Reset Link makes a
          new one.
        </p>
      </div>
    );
  },
);
