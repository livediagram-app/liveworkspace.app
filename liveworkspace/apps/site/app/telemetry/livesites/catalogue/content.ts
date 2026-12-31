// What gets made: sites, tabs, what is added to a site and edited, undo, export and import (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';

// Filling out existing stacks.
export const TEMPLATE_LINKS = chart(
  'UI',
  'Used',
  'Template Links',
  'A site made straight from a template link into /new, skipping the wizard.',
  { types: ['TemplateLink'] },
);

export const LINKS_REMOVED = chart(
  'Element',
  'Unlinked',
  'Sections Disconnected',
  "A connected section disconnected from the other app's item it showed.",
  { rising: 'neutral' },
);

// Design lifecycle.
export const SITES_LOADED: Metric = {
  category: 'Document',
  action: 'Loaded',
  type: null,
  title: 'Sites Loaded',
  blurb:
    'A site was opened, counted on every open (including a page refresh), not just the first time. Includes the first open of every new site, straight after it is created.',
};

export const SITES_CREATED: Metric = {
  category: 'Document',
  action: 'Created',
  // A new site is typed by where it is kept; Automations' rules, drafts and secrets are Created too, charted
  // below, never counted as sites.
  typeIn: (t) => t === 'Cloud' || t === 'Offline',
  title: 'Sites Created',
  blurb: 'New sites from the New Site wizard, stored in the cloud or Offline.',
};

export const SITES_RENAMED: Metric = {
  category: 'Document',
  action: 'Renamed',
  type: null,
  title: 'Sites Renamed',
};

export const SITES_DELETED: Metric = {
  rising: 'neutral',
  category: 'Document',
  action: 'Deleted',
  // Untyped: an automation rule's deletion is typed, and charted with Automations.
  typeIn: (t) => t === null,
  title: 'Sites Deleted',
};

export const SITES_DUPLICATED: Metric = {
  category: 'Document',
  action: 'Duplicated',
  allTypes: true,
  title: 'Sites Duplicated',
  blurb: 'A site copied from the Explorer, or a shared site cloned into your own account.',
};

// Offline Mode (docs/specs/006-site/offline-mode.md): a site kept only in this browser, and the two
// conversions between the stores. Created Offline is a subset of Sites
// Created, so it sits in Design Actions outside the headline as well as
// heading its own stack.
export const CREATED_OFFLINE = chart(
  'Document',
  'Created',
  'Created Offline',
  'A new site kept only in this browser (Offline Mode), never sent to the server. Part of Sites Created.',
  { types: ['Offline'] },
);

export const TAKEN_OFFLINE = chart(
  'Document',
  'Moved',
  'Taken Offline',
  'A cloud site converted to Offline Mode with Take Offline, so it now lives only in this browser.',
  { types: ['TakenOffline'] },
);

export const SAVED_TO_CLOUD = chart(
  'Document',
  'Moved',
  'Saved to Cloud',
  'A site kept Offline synced up to the server with Sync Site, so it can be shared.',
  { types: ['SavedToCloud'], rising: 'neutral' },
);

export const OFFLINE_MODE: MetricStack = {
  stack: true,
  title: 'Offline Mode',
  blurb:
    'Sites kept only in this browser (where a guest starts): made there, taken offline from the cloud, and synced back up.',
  members: [CREATED_OFFLINE, TAKEN_OFFLINE, SAVED_TO_CLOUD],
};

// Tab lifecycle.
export const TABS_LOADED: Metric = {
  category: 'Tab',
  action: 'Loaded',
  type: null,
  title: 'Tabs Loaded',
  blurb:
    "A tab's content was fetched for viewing, counted each time (the first tab when a site opens, then each tab switched to).",
};

export const TABS_CREATED: Metric = {
  category: 'Tab',
  action: 'Created',
  type: null,
  title: 'Tabs Created',
};

export const TABS_DELETED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Deleted',
  type: null,
  title: 'Tabs Deleted',
};

// Exports sit in the Export & Import stack below.

export const EXPORTS: Metric = {
  category: 'Document',
  action: 'Exported',
  allTypes: true,
  title: 'Exports',
  blurb:
    "A tab or selection exported, across every format (PNG, SVG, PDF, JSON), a site's pages as PNG and PDF included. For JSON, copying to the clipboard counts as an export too.",
};

// The site + tab lifecycle as stacks (Dashboard). Loaded is the opens
// signal (every open, including a page refresh and a new site's first),
// read against the once-per-object Created beside it. It is a different unit
// from the changes, and counts every new site a second time, so neither
// head adds it in: each totals the changes made.
// A plan made for a Contact form's answers from Send Answers To (livesites docs/specs/030-site/section-library.md "A
// plan made for the answers"): a plan in liveplanner, never counted as a site.
export const CONTACT_PLANS_MADE = chart(
  'Document',
  'Created',
  'Contact Plans Made',
  "A liveplanner plan made from a Contact section's Send Answers To, set up for its form.",
  { types: ['SiteContactPlan'] },
);

export const SITE_ACTIONS: MetricStack = {
  stack: true,
  title: 'Site Actions',
  blurb:
    'Sites opened, made, renamed, deleted and duplicated, and how new ones were started: Start Blank, a template link, or Offline (those three are part of Sites Created), how often the wizard was backed out of with Escape, and the plans made for Contact forms.',
  members: [
    SITES_LOADED,
    SITES_CREATED,
    SITES_RENAMED,
    SITES_DELETED,
    SITES_DUPLICATED,
    TEMPLATE_LINKS,
    CREATED_OFFLINE,
    CONTACT_PLANS_MADE,
  ],
  headline: [SITES_CREATED, SITES_RENAMED, SITES_DELETED, SITES_DUPLICATED],
};

// The Trash (docs/specs/013-workspace/trash.md): the backstop behind every
// design delete. Whether anyone comes back for a deleted design is the
// question, so restores lead; each chart counts every Trash (Personal, Team).
export const SITES_RESTORED = chart(
  'Trash',
  'Restored',
  'Sites Restored',
  'A deleted site brought back from the Trash, from the Trash itself or from its deleted page.',
);

export const SITES_DELETED_FOR_GOOD = chart(
  'Trash',
  'Deleted',
  'Deleted for Good',
  'A site in the Trash deleted permanently, ahead of its time.',
  { rising: 'neutral' },
);

export const TRASH_EMPTIED = chart(
  'Trash',
  'Cleared',
  'Trash Emptied',
  'Empty Trash on one group: your sites or a team’s.',
  { rising: 'neutral' },
);

export const TRASH: MetricStack = {
  rising: 'neutral',
  stack: true,
  title: 'Trash',
  blurb:
    'Deleted sites wait in the Trash for 7 days on Free or 30 on Pro. Opening it, restoring from it, deleting for good, and emptying it.',
  members: [SITES_RESTORED, SITES_DELETED_FOR_GOOD, TRASH_EMPTIED],
};

const TAB_CHANGES = [TABS_CREATED, TABS_DELETED];

export const TAB_ACTIONS: MetricStack = {
  stack: true,
  title: 'Tab Actions',
  blurb: 'Tabs opened, then everything done to one: made and deleted.',
  headline: TAB_CHANGES,
  members: [TABS_LOADED, TABS_CREATED, TABS_DELETED],
};

// Side by side tabs (docs/specs/007-editor/split-view.md): a tab opened beside the one being
// edited (by dragging its pill to the right edge, or from the tab menu), the editor moved between
// the panes, and
// the split closed.
export const SIDE_BY_SIDE_OPENED: Metric = {
  category: 'Tab',
  action: 'Opened',
  typeIn: (type) => type === 'SideBySideDrag' || type === 'SideBySideMenu',
  title: 'Opened Side by Side',
  blurb: 'A tab opened beside the one being edited: dragged to the right edge, or from its menu.',
};

export const SIDE_BY_SIDE_FOCUSED: Metric = {
  category: 'Tab',
  action: 'Selected',
  typeIn: (type) => type === 'SideBySideClick' || type === 'SideBySideHover',
  title: 'Side by Side Switches',
  blurb:
    'The editor moved to the other pane: a click there, or the pointer resting there. Ranked by which.',
};

export const SIDE_BY_SIDE_CLOSED: Metric = {
  rising: 'neutral',
  category: 'Tab',
  action: 'Closed',
  type: 'SideBySide',
  title: 'Side by Side Closed',
};

export const SIDE_BY_SIDE: MetricStack = {
  stack: true,
  title: 'Side by Side',
  blurb: 'Two tabs on screen at once: how often a split is opened, worked across and closed.',
  headline: SIDE_BY_SIDE_OPENED,
  members: [SIDE_BY_SIDE_OPENED, SIDE_BY_SIDE_FOCUSED, SIDE_BY_SIDE_CLOSED],
};

// Connected tabs (liveworkspace/docs/specs/004-index/connected-tabs.md): a file from any app connected as a tab, one
// way or both, connected again, and a connected tab opened. Sent by the shared workbench code.
export const FILES_CONNECTED: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'Connected',
  title: 'Files Connected',
  blurb: 'A file from any liveworkspace app connected as a tab, one way.',
};

export const FILES_CONNECTED_BOTH_WAYS: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'ConnectedBoth',
  title: 'Connected Both Ways',
  blurb: 'A file connected with Connect both files, so it gained a tab back here too.',
};

export const FILES_CONNECTED_AGAIN: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'ConnectedAgain',
  title: 'Connected Again',
  blurb:
    'A connected tab mended with Connect Again, after its link was removed or it came with a copy.',
};

// Embed File (liveworkspace/docs/specs/004-index/live-embeds.md "Telemetry"): the shared window an Embed on a page
// picks a file in. A site has one tab, so it connects none today.
export const FILES_EMBED_CONNECTED: Metric = {
  category: 'Tab',
  action: 'Added',
  type: 'EmbedConnected',
  title: 'Connected by Embed File',
  blurb: 'A file connected as a tab by Embed File as it was embedded, with the role it asked.',
};

export const CONNECTED_TABS_OPENED: Metric = {
  category: 'Tab',
  action: 'Opened',
  type: 'Connected',
  title: 'Connected Tabs Opened',
  blurb: 'Someone opened the file a connected tab stands for. Read against files connected.',
};

export const CONNECTED_TABS: MetricStack = {
  stack: true,
  title: 'Connected Tabs',
  blurb: 'Files from other apps (or this one) connected as tabs, and how often people follow them.',
  headline: FILES_CONNECTED,
  members: [
    FILES_CONNECTED,
    FILES_CONNECTED_BOTH_WAYS,
    FILES_CONNECTED_AGAIN,
    FILES_EMBED_CONNECTED,
    CONNECTED_TABS_OPENED,
  ],
};

// What the editor puts into a site. Copies are counted apart, as Elements Duplicated.
export const ELEMENTS_ADDED = chart(
  'Element',
  'Added',
  'Site Parts Added',
  'A page, section, connected section, item, eyebrow line, video or embed added to a site.',
);

// ---- Every other event, so nothing lands only in Search (docs/specs/017-telemetry/telemetry.md) ----------
// `metric-emitters.test` fails if an event the repo can send has no chart.

export const ELEMENTS_CHANGED = chart(
  'Element',
  'Changed',
  'Elements Changed',
  'A page made the home page, hidden or shown in the menu, or a section given another layout.',
);

export const ELEMENTS_DELETED = chart(
  'Element',
  'Deleted',
  'Elements Deleted',
  'A page, a section or an item in one removed.',
  { rising: 'neutral' },
);

export const ELEMENTS_DUPLICATED = chart(
  'Element',
  'Duplicated',
  'Elements Duplicated',
  'A page, a section or an item in one duplicated.',
);

export const ELEMENTS_REORDERED = chart(
  'Element',
  'Reordered',
  'Elements Reordered',
  'A page, a section or an item in one moved to a new place in the order.',
);

// Image search (docs/specs/009-elements/image-search.md): searches run in the
// image picker.
export const IMAGE_SEARCHES = chart(
  'Element',
  'Searched',
  'Image Searches',
  "Searches run in the image picker's Search tab, for openly licensed pictures.",
  { types: ['Image'] },
);

// A site's pages moved into another page or out of one, from the Pages sidebar's site map (livesites
// docs/specs/004-interface-design/site-editor.md "Pages sidebar").
export const SITE_PAGES_NESTED = chart(
  'Element',
  'Moved',
  'Site Pages Nested',
  'A page moved inside another page, or out of one, in the Pages sidebar: by drag, the More menu or Alt and the arrows.',
  { types: ['SitePageInside', 'SitePageOut'] },
);

export const ELEMENT_EDITING: MetricStack = {
  stack: true,
  title: 'Element Editing',
  blurb:
    'Everything done to a page, section or item after it is added: changed, deleted, duplicated, reordered, disconnected.',
  members: [
    ELEMENTS_CHANGED,
    ELEMENTS_DELETED,
    ELEMENTS_DUPLICATED,
    ELEMENTS_REORDERED,
    IMAGE_SEARCHES,
    LINKS_REMOVED,
    SITE_PAGES_NESTED,
  ],
  seeAlso: { tab: 'editing', label: 'See Each Formatting Control on the Editing Tab' },
};

// Undo and redo. (Document·Reverted, the removed Activity panel's per-entry revert, is a
// retired event: dropped before any chart, see retired-events.ts.)
export const UNDOS = chart('Document', 'Undone', 'Undos', 'A change undone.', {
  rising: 'neutral',
});

export const REDOS = chart('Document', 'Redone', 'Redos', 'An undo redone.', { rising: 'neutral' });

export const UNDO_AND_REDO: MetricStack = {
  stack: true,
  title: 'Undo & Redo',
  blurb: 'Changes taken back with undo, or put back with redo.',
  members: [UNDOS, REDOS],
  rising: 'neutral',
};

// Export and import.
export const EXPORT_OPTIONS = chart(
  'UI',
  'Toggled',
  'Export Options',
  'Image export options: the canvas pattern.',
  { types: ['PatternExport'] },
);

export const EXPORT_AND_IMPORT: MetricStack = {
  stack: true,
  title: 'Export & Import',
  blurb: 'Sites leaving livesites as files and text.',
  members: [EXPORTS, EXPORT_OPTIONS],
  seeAlso: { tab: 'editing', label: 'See Each Export Format on the Editing Tab' },
};
