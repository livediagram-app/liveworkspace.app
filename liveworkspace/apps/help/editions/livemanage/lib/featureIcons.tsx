import {
  lucideAppWindow,
  lucideCalendar,
  lucideCalendarClock,
  lucideChartLine,
  lucideCircleCheck,
  lucideClock,
  lucideDownload,
  lucideFolder,
  lucideFolderRoot,
  lucideListChecks,
  lucideListTodo,
  lucideMail,
  lucideMessageSquare,
  lucidePalette,
  lucidePanelsTopLeft,
  lucidePencilLine,
  lucideSlidersHorizontal,
  lucideSmile,
  lucideStar,
  lucideTable,
  lucideTag,
  lucideUsers,
  lucideWorkflow,
} from '@liveworkspace/icons/lucide';
import { Glyph as UiGlyph, Prims } from '@liveworkspace/ui';
import type { ReactNode } from 'react';

/** Feature slug → icon (full <svg>), for the home grid, the features index and the MDX <Feature> cards. Outline
 *  glyphs at w-6 h-6, `currentColor` so the call site sets the hue (featureColours.ts). The shared features keep the
 *  glyphs every edition draws them with. */
export function Glyph({ children }: { children: ReactNode }) {
  return (
    <UiGlyph size={24} units={24} className="h-6 w-6">
      {children}
    </UiGlyph>
  );
}

/** One lucide glyph, drawn the way every card glyph is. */
export const lucide = (prims: Parameters<typeof Prims>[0]['prims']) => (
  <Glyph>
    <Prims prims={prims} />
  </Glyph>
);

export const FEATURE_ICONS: Record<string, ReactNode> = {
  // ---- People ----
  // A card with a person on it: their details.
  'person-details': (
    <Glyph>
      <path d="M3 5h18v14H3zM8.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16.5a3 3 0 0 1 6 0M14.5 9.5h4M14.5 13h4" />
    </Glyph>
  ),
  // A winding path between two stops: a journey.
  journeys: (
    <Glyph>
      <path d="M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16" />
    </Glyph>
  ),
  // A spark: what AI drafts.
  'person-ai': (
    <Glyph>
      <path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9zM18.5 15v5M16 17.5h5" />
    </Glyph>
  ),
  // Records down a rail: the Timeline.
  'person-timeline': (
    <Glyph>
      <path d="M6 3v18M6 5.5h.01M6 12h.01M6 18.5h.01M10 4h10v4H10zM10 10.5h7v4h-7zM10 17h9v3.5h-9z" />
    </Glyph>
  ),
  // A rising line: a performance entry.
  'performance-entries': (
    <Glyph>
      <path d="M3 17l6-6 4 4 8-9M15 6h6v6" />
    </Glyph>
  ),
  'meetings-and-comments': lucide(lucideCalendar),
  'person-year': lucide(lucideChartLine),
  // A paperclip: a file connected to a person.
  'person-files': (
    <Glyph>
      <path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.6 1.6 0 0 1-2.3-2.3l7.6-7.6" />
    </Glyph>
  ),
  'person-style': lucide(lucidePalette),
  'export-a-person': lucide(lucideDownload),
  // A camera: the file as it stands.
  'person-snapshots': (
    <Glyph>
      <path d="M4 8h3.5L9.5 5h5l2 3H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />
    </Glyph>
  ),
  // A dial: what each plan allows.
  'people-limits': (
    <Glyph>
      <path d="M4 17a9 9 0 1 1 16 0M12 14l4-5M12 14h.01" />
    </Glyph>
  ),
  // ---- Catchups ----
  'log-a-catchup': lucide(lucideMessageSquare),
  // A dashed speech bubble: a catchup still in draft.
  'catchup-drafts': (
    <Glyph>
      <path d="M4 5h2.5M9.5 5h5M17.5 5H20v2.5M20 10.5v2.5M20 16h-4M13 16H9l-5 4v-4M4 13v-2.5M4 7.5V5" />
    </Glyph>
  ),
  'catchup-sentiment': lucide(lucideSmile),
  // A notebook: the notes.
  'catchup-notes': (
    <Glyph>
      <path d="M7 3h12v18H7zM4 7h3M4 12h3M4 17h3M11 8h5M11 12h5M11 16h3" />
    </Glyph>
  ),
  'catchup-themes': lucide(lucideTag),
  'person-actions': lucide(lucideListChecks),
  'the-action-list': lucide(lucideListTodo),
  // An alarm clock: a reminder for next time.
  'catchup-reminders': (
    <Glyph>
      <path d="M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 9.5V13l2.5 1.5M3.5 7L7 4M20.5 7L17 4" />
    </Glyph>
  ),
  'next-catchup': lucide(lucideCalendarClock),
  // Two arrows chasing each other: how often you meet.
  'rhythm-and-nudges': (
    <Glyph>
      <path d="M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4" />
    </Glyph>
  ),
  'summary-email': lucide(lucideMail),
  // ---- Reviews ----
  'start-a-review': lucide(lucideStar),
  // A pin: evidence worth keeping to hand.
  'review-evidence': (
    <Glyph>
      <path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8" />
    </Glyph>
  ),
  'write-a-review': lucide(lucidePencilLine),
  'rating-scales': lucide(lucideSlidersHorizontal),
  'complete-and-reopen-a-review': lucide(lucideCircleCheck),
  // ---- Collaboration, Tools and User Interface ----
  'person-roles': lucide(lucideTable),
  // A warning sign: what sharing a person shows.
  'before-you-share-a-person': (
    <Glyph>
      <path d="M12 3l9.5 17h-19zM12 10v4.5M12 17.2h.01" />
    </Glyph>
  ),
  'people-automations': lucide(lucideWorkflow),
  'person-layout': lucide(lucideAppWindow),
  // ---- Shared with every app ----
  sharing: (
    <Glyph>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </Glyph>
  ),
  teams: (
    <Glyph>
      <Prims prims={lucideUsers} />
    </Glyph>
  ),
  'roles-and-invites': (
    <Glyph>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 7l9.5 6 9.5-6" />
      <circle cx="12" cy="15" r="1.6" />
      <path d="M9.6 18.8a2.6 2.6 0 014.8 0" />
    </Glyph>
  ),
  'team-shared-documents': (
    <Glyph>
      <path d="M2.5 8A1.5 1.5 0 014 6.5h4L9.5 8.5h5A1.5 1.5 0 0116 10v7.5A1.5 1.5 0 0114.5 19H4A1.5 1.5 0 012.5 17.5z" />
      <path d="M17.5 8.5H22" />
      <path d="M19.5 6l2.5 2.5-2.5 2.5" />
    </Glyph>
  ),
  'audit-log': (
    <Glyph>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z" />
      <path d="M9 10h6M9 13h6M9 16h3.5" />
    </Glyph>
  ),
  // A building with its floors: the organisation every team sits in.
  organisations: (
    <Glyph>
      <path d="M6 21V4.5a1.5 1.5 0 011.5-1.5h6A1.5 1.5 0 0115 4.5V21" />
      <path d="M15 9h3.5A1.5 1.5 0 0120 10.5V21" />
      <path d="M3.5 21h17M9 7h3M9 11h3M9 15h3" />
    </Glyph>
  ),
  // A spreadsheet with a person arriving from it: many people imported at once.
  'import-people': (
    <Glyph>
      <rect x="3" y="3.5" width="12" height="15" rx="1.5" />
      <path d="M3 8h12M3 12.5h12M8 3.5v15" />
      <circle cx="18" cy="14" r="2.2" />
      <path d="M14.2 21a3.8 3.8 0 017.6 0" />
    </Glyph>
  ),
  // A lightning bolt inside a turning loop: a rule that runs on its own, again and again.
  automations: (
    <Glyph>
      <path d="M4.5 12a7.5 7.5 0 0112.9-5.2" />
      <path d="M17.8 3.6v3.4h-3.4" />
      <path d="M19.5 12a7.5 7.5 0 01-12.9 5.2" />
      <path d="M6.2 20.4V17h3.4" />
      <path d="M12.8 7.8l-3.3 4.9h3l-.8 3.5 3.3-4.9h-3z" />
    </Glyph>
  ),
  // Light/dark mode guide.
  'dark-mode': (
    <Glyph>
      <path d="M21 12.8A8 8 0 1 1 11.2 3a6 6 0 0 0 9.8 9.8z" />
    </Glyph>
  ),
  'explorer-panel': (
    <Glyph>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M12 9h6M12 13h6" />
    </Glyph>
  ),
  'search-teams': (
    <Glyph>
      <path d="M3 7a1.5 1.5 0 011.5-1.5h4L10 7.5h8A1.5 1.5 0 0119.5 9v8.5A1.5 1.5 0 0118 19H4.5A1.5 1.5 0 013 17.5z" />
      <circle cx="9.5" cy="12" r="1.5" />
      <path d="M7.2 16.2a2.5 2.5 0 014.6 0" />
      <circle cx="14.5" cy="12" r="1.5" />
      <path d="M12.2 16.2a2.5 2.5 0 014.6 0" />
    </Glyph>
  ),
  'explorer-page': (
    <Glyph>
      <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
    </Glyph>
  ),
  home: (
    <Glyph>
      <path d="M4 11.5 12 4.5l8 7" />
      <path d="M6 10v9.5h4.5v-5h3v5H18V10" />
    </Glyph>
  ),
  'personal-space': (
    <Glyph>
      <Prims prims={lucideFolder} />
    </Glyph>
  ),
  recent: (
    <Glyph>
      <Prims prims={lucideClock} />
    </Glyph>
  ),
  'shared-with-you': (
    <Glyph>
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="17" cy="6.5" r="2.5" />
      <circle cx="17" cy="17.5" r="2.5" />
      <path d="M8.2 10.8l6.6-3.4M8.2 13.2l6.6 3.4" />
    </Glyph>
  ),
  'uploaded-files': (
    <Glyph>
      <path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z" />
      <path d="M13 3v6h6M12 17.5v-5M9.5 15l2.5-2.5 2.5 2.5" />
    </Glyph>
  ),
  'team-spaces': (
    <Glyph>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M16 6.5a3 3 0 0 1 0 5.8M17 19a5.5 5.5 0 0 0-3-4.9" />
    </Glyph>
  ),
  folders: (
    <Glyph>
      <path d="M2.5 6.5A1.5 1.5 0 014 5h3.5L9 6.5h4A1.5 1.5 0 0114.5 8v2" />
      <path d="M2.5 6.5v10A1.5 1.5 0 004 18h4" />
      <path d="M9 12.5A1.5 1.5 0 0110.5 11h2l1.5 1.5h4a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5h-8A1.5 1.5 0 019 19z" />
    </Glyph>
  ),
  'default-folders': (
    <Glyph>
      <path d="M3 10.5A1.5 1.5 0 014.5 9h3L9 10.5h10.5A1.5 1.5 0 0121 12v6.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5z" />
      <path d="M12 3v8.5" />
      <path d="M9 8.5l3 3 3-3" />
    </Glyph>
  ),
  filters: (
    <Glyph>
      <path d="M3 4.5h18l-7 8v6l-4 2v-8z" />
    </Glyph>
  ),
  'card-and-details-views': (
    <Glyph>
      <path d="M3 7h6M3 12h6M3 17h6" />
      <rect x="12.5" y="5" width="8.5" height="6" rx="1.5" />
      <rect x="12.5" y="13" width="8.5" height="6" rx="1.5" />
    </Glyph>
  ),
  activity: (
    <Glyph>
      <path d="M3 13.5V18a2 2 0 002 2h14a2 2 0 002-2v-4.5" />
      <path d="M3 13.5h4.5l1.5 2.5h6l1.5-2.5H21" />
      <path d="M8.5 7.5 11 10l4.5-5" />
    </Glyph>
  ),
  profile: (
    <Glyph>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="2.8" />
      <path d="M6.5 19a6 6 0 0111 0" />
    </Glyph>
  ),
  settings: (
    <Glyph>
      <rect x="3" y="5" width="18" height="6" rx="3" />
      <circle cx="7.5" cy="8" r="1.6" fill="currentColor" stroke="none" />
      <rect x="3" y="14" width="18" height="6" rx="3" />
      <circle cx="16.5" cy="17" r="1.6" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  'the-search-panel': (
    <Glyph>
      <circle cx="11" cy="11" r="7" />
      <path d="M16 16l5 5" />
    </Glyph>
  ),
  'command-palette': (
    <Glyph>
      <rect x="2.5" y="7" width="19" height="10" rx="2.5" />
      <path d="M6 10.5l2 1.5-2 1.5" />
      <path d="M11 13.5h7" />
    </Glyph>
  ),
};

/** Top-level feature category → glyph, the floor for a feature without its own. */
export const FEATURE_CATEGORY_ICONS: Record<string, ReactNode> = {
  // A person: whose file it is.
  people: (
    <Glyph>
      <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />
    </Glyph>
  ),
  catchups: lucide(lucideMessageSquare),
  reviews: lucide(lucideStar),
  collaboration: lucide(lucideUsers),
  explorer: lucide(lucideFolderRoot),
  'user-interface': lucide(lucideAppWindow),
  // A wrench.
  tools: (
    <Glyph>
      <path d="M14.5 5.5a3.5 3.5 0 00-4.8 4.6l-6 6a1.5 1.5 0 002.1 2.1l6-6a3.5 3.5 0 004.6-4.8l-2.3 2.3-2-2 2.4-2.2z" />
    </Glyph>
  ),
  'search-panel': lucide(lucidePanelsTopLeft),
};
