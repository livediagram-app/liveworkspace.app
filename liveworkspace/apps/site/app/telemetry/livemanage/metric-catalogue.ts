// livemanage's charts (livemanage/docs/specs/017-telemetry/telemetry.md). Its events say which kind of thing was done,
// never how anyone is doing or was rated, so no chart here can either.
import { pageViewApp, type PageViewApp } from '@livemanage/api-schema';
import {
  EDITOR_TIMING_METRICS,
  parseTimingType,
  WEB_VITAL_APPS,
  WEB_VITALS,
  webVitalMetric,
} from '@liveworkspace/api-schema/timing-telemetry';
import { chart } from '../_shared/catalogue-helpers';
import { isRecovery, isServerCrash, kindOf } from '../_shared/error-kinds';
import { HOME_START_TYPES } from '../_shared/home-picks';
import type { Metric, MetricStack } from '../_shared/metric-series';
import { isHelpArticleType } from '../_shared/opened-types';
import type { TimingChart } from '../_shared/timing-stats';

const stack = (
  title: string,
  blurb: string,
  members: Metric[],
  rest: Omit<MetricStack, 'stack' | 'title' | 'blurb' | 'members'> = {},
): MetricStack => ({ stack: true, title, blurb, members, ...rest });

const isOneOf =
  (...types: (string | null)[]) =>
  (type: string | null) =>
    types.includes(type);
const startsWith = (prefix: string) => (type: string | null) => type?.startsWith(prefix) ?? false;

// ---- People and their records ------------------------------------------------

export const PEOPLE_ADDED = chart(
  'Person',
  'Created',
  'People Added',
  'A person added, by typing a name, picking someone from a team, starting blank or opening a file.',
);

export const VIEWS_OPENED = stack(
  'Views Opened',
  'Which view of a person people turn to: the timeline, the year, actions, journeys, performance or files.',
  (['Timeline', 'Year', 'Actions', 'Journeys', 'Performance', 'Files'] as const).map((view) =>
    chart('Person', 'Opened', view, `Someone opened a person’s ${view} view.`, { types: [view] }),
  ),
);

const RECORD_WORDS = {
  Catchup: ['Catchups Started', 'A catchup started from the timeline.'],
  Performance: ['Performance Entries', 'A performance entry added. Good or bad is never counted.'],
  Meeting: ['Meetings', 'A meeting noted.'],
  Comment: ['Comments', 'A comment added to the timeline.'],
  Journey: ['Journeys', 'A journey started. What it plans is never counted.'],
  Action: ['Actions', 'An action added on its own, not in a catchup or a meeting.'],
} as const;

export const CATCHUPS_FINISHED = chart(
  'Record',
  'Changed',
  'Catchups Finished',
  'A catchup marked as finished.',
  { types: ['Finished'] },
);

export const RECORDS_ADDED = stack(
  'Records Added',
  'What people write down, by kind. Never what it says or how it was judged.',
  Object.entries(RECORD_WORDS).map(([type, [title, blurb]]) =>
    chart('Record', 'Created', title, blurb, { types: [type] }),
  ),
);

export const REVIEWS_STARTED = chart('Review', 'Created', 'Reviews Started', 'A review started.');
export const REVIEWS_COMPLETED = chart(
  'Review',
  'Changed',
  'Reviews Completed',
  'A review completed. Its rating is never counted.',
  { types: ['Completed'] },
);
export const REVIEWS = stack(
  'Reviews',
  'Reviews from start to finish, and changes to the rating scale.',
  [
    REVIEWS_STARTED,
    chart('Review', 'Changed', 'Reviews Moved On', 'A review moved to draft or in progress.', {
      types: ['Draft', 'InProgress'],
      rising: 'neutral',
    }),
    REVIEWS_COMPLETED,
    chart('Review', 'Changed', 'Rating Scales Changed', 'A person’s rating scale changed.', {
      types: ['Scale'],
      rising: 'neutral',
    }),
  ],
  { headline: REVIEWS_STARTED },
);

export const ACTIONS_FINISHED = chart(
  'Action',
  'Changed',
  'Actions Finished',
  'An agreed action ticked off.',
  { types: ['Finished'] },
);
export const FOLLOW_UP = stack(
  'Following Up',
  'What was agreed, and what to bring up next time.',
  [
    ACTIONS_FINISHED,
    chart('Action', 'Changed', 'Actions Reopened', 'A finished action opened again.', {
      types: ['Reopened'],
      rising: 'neutral',
    }),
    chart('Action', 'Changed', 'Actions Assigned', 'An action given to someone.', {
      types: ['Assigned'],
    }),
    chart('Action', 'Created', 'Steps Made Actions', 'A journey’s step given a name and a date.', {
      types: ['Step'],
    }),
    chart('UI', 'Opened', 'Plan Cards Opened', 'An action’s card on a plan board opened from it.', {
      types: ['SentCard'],
    }),
    chart('Reminder', 'Changed', 'Reminders Covered', 'Something to bring up ticked off.', {
      types: ['Ticked'],
    }),
    chart('Reminder', 'Changed', 'Reminders Moved On', 'Something to bring up left for later.', {
      types: ['MovedOn'],
      rising: 'neutral',
    }),
  ],
  { headline: ACTIONS_FINISHED },
);

export const STYLE_CHANGES = stack('Style', 'A person’s colour or backdrop changed.', [
  chart('Style', 'Changed', 'Colours Picked', 'A colour picked. Which one isn’t counted.', {
    types: ['Colour'],
  }),
  chart('Style', 'Changed', 'Backdrops Picked', 'A backdrop picked. Which one isn’t counted.', {
    types: ['Backdrop'],
  }),
]);

export const CONNECTED_FILES = stack(
  'Connected Files',
  'Files from other apps kept with a person.',
  [
    chart(
      'File',
      'Added',
      'Files Connected',
      'A file somebody already had, connected to a person.',
    ),
    chart('File', 'Created', 'Files Made', 'A file made in another app from a person’s Files.'),
  ],
);

const AI_DRAFT_WORDS = {
  Prepare: ['Catchups Prepared', 'Things to bring up next time.'],
  Notes: ['Notes Tidied', 'Notes put in order, or the actions in them found.'],
  Review: ['Reviews Drafted', 'The empty parts of a review.'],
  Field: ['Fields Written', 'One field, from the lightbulb in it.'],
  Journey: ['Journeys Planned', 'A journey’s phases and steps.'],
} as const;
export const AI_DRAFTS = stack(
  'AI Drafts',
  'Someone asked AI for a draft. What was sent and what came back are never counted.',
  Object.entries(AI_DRAFT_WORDS).map(([type, [title, blurb]]) =>
    chart('Ai', 'Ran', title, blurb, { types: [type] }),
  ),
);

export const AI_SETTINGS = stack('AI Settings', 'Settings › AI, reached from an AI draft.', [
  chart('UI', 'Opened', 'Opened From a Draft', 'Setup Key, Change or Fix Key pressed on a draft.', {
    types: ['AiSourceSettings'],
  }),
  chart('UI', 'Added', 'Keys Added From a Draft', 'A key added after opening it from there.', {
    types: ['AiSourceKey'],
  }),
]);

export const SUMMARIES_PREVIEWED = chart(
  'Summary',
  'Opened',
  'Summary Previews',
  'The catchup summary email previewed. How many are sent is under Emails Sent.',
);

export const COPIES_AND_MOVES = stack(
  'Copies and Offline',
  'People saved as a file, and moved between this device and the account.',
  [
    chart('Document', 'Exported', 'Exports', 'A person saved as a livemanage file or as Markdown.'),
    chart(
      'Document',
      'Moved',
      'Saved to the Cloud',
      'A person kept offline moved to the account.',
      {
        types: ['SavedToCloud'],
      },
    ),
    chart('Document', 'Moved', 'Taken Offline', 'A person moved to this device alone.', {
      types: ['TakenOffline'],
      rising: 'neutral',
    }),
  ],
);

const isAutomation = startsWith('Automation');
export const AUTOMATIONS = stack(
  'Automations',
  'Rules made, switched, tested and removed. Never what a rule says.',
  [
    chart('Document', 'Created', 'Rules Made', 'A rule, a draft of one or a secret for one made.', {
      typeIn: isAutomation,
    }),
    chart('Document', 'Toggled', 'Rules Switched', 'A rule switched on or off, or taken over.', {
      typeIn: isAutomation,
      rising: 'neutral',
    }),
    chart('Document', 'Changed', 'Secrets Changed', 'A secret a rule uses changed.', {
      typeIn: isAutomation,
      rising: 'neutral',
    }),
    chart('Document', 'Copied', 'Secrets Copied', 'A secret a rule uses copied.', {
      typeIn: isAutomation,
      rising: 'neutral',
    }),
    chart('Document', 'Deleted', 'Rules Deleted', 'A rule deleted.', {
      typeIn: isAutomation,
      rising: 'neutral',
    }),
    chart('Document', 'Tested', 'Rules Tested', 'A rule tried out before it was relied on.'),
    chart('Document', 'Ran', 'Rules Run by Hand', 'A rule run by pressing Run.'),
    chart(
      'UI',
      'Opened',
      'Automations Opened',
      'The Automations dialog, or a template in it, opened.',
      {
        typeIn: isAutomation,
      },
    ),
  ],
);

export const EDITOR_SEARCH = stack('Search', 'The editor’s search. Never what was typed.', [
  chart('Search', 'Opened', 'Search Opened', 'Search opened.'),
  chart('Search', 'Searched', 'Searches', 'Something searched for.'),
  chart('Search', 'Selected', 'Results Picked', 'A result picked.'),
]);

// ---- The Explorer, sharing and the Inbox -------------------------------------

export const SHARING = stack(
  'Sharing',
  'Share links made and turned off, and what the Share dialog is used for.',
  [
    chart(
      'Document',
      'Shared',
      'Share Links Made',
      'A link made or changed, by level and lifetime.',
    ),
    chart('Document', 'Removed', 'Share Links Turned Off', 'A link turned off.', {
      types: ['ShareLink'],
      rising: 'neutral',
    }),
    chart('UI', 'Copied', 'Links Copied', 'A link copied from the Share dialog.', {
      types: ['ShareLink'],
    }),
  ],
);

export const EXPLORER = stack('Explorer', 'How people find and arrange their files.', [
  chart(
    'Explorer',
    'Selected',
    'Filters Used',
    'The Explorer narrowed. Which value isn’t counted.',
  ),
  chart('Home', 'Selected', 'First Starts', 'A start taken from a new account’s Home.', {
    types: HOME_START_TYPES,
  }),
  chart('Home', 'Selected', 'Picks From Home', 'Something opened from Home’s lists.', {
    typeIn: (type) => !(HOME_START_TYPES as readonly (string | null)[]).includes(type),
  }),
  chart('Home', 'Opened', 'Welcome Shown', 'A new account shown its first Home.'),
  chart('Home', 'Loaded', 'Home Retried', 'Home was slow to load, or was asked for again.', {
    rising: 'bad',
  }),
  chart('UI', 'Toggled', 'Views Switched', 'List, cards or details picked in the Explorer.', {
    typeIn: startsWith('ExplorerView'),
    rising: 'neutral',
  }),
]);

export const FOLDERS = stack('Folders', 'Folders made and looked after. Never their names.', [
  chart('Folder', 'Created', 'Folders Made', 'A folder made.'),
  chart('Folder', 'Renamed', 'Folders Renamed', 'A folder renamed.'),
  chart('Folder', 'Moved', 'Folders Moved', 'A folder put somewhere else.', { rising: 'neutral' }),
  chart('Folder', 'Deleted', 'Folders Deleted', 'A folder deleted.', { rising: 'neutral' }),
  chart('Folder', 'Changed', 'Default Folders Set', 'A default folder set.'),
  chart('Folder', 'Cleared', 'Default Folders Cleared', 'A default folder cleared.', {
    rising: 'neutral',
  }),
]);

export const TRASH = stack('Trash', 'What goes for good, and what comes back.', [
  chart('Trash', 'Restored', 'Restored', 'Someone brought back from the Trash.'),
  chart('Trash', 'Deleted', 'Deleted for Good', 'Someone deleted for good.', { rising: 'neutral' }),
  chart('Trash', 'Cleared', 'Trash Emptied', 'A Trash emptied.', { rising: 'neutral' }),
]);

export const INBOX = stack('Inbox', 'The Inbox, opened and worked through.', [
  chart('Activity', 'Opened', 'Inbox Opened', 'The Inbox opened on its own page.'),
  chart('Activity', 'Selected', 'Rows Followed', 'A row followed to what it is about.'),
  chart('Activity', 'Resolved', 'Marked Done', 'Something in the Inbox marked as done.'),
  chart('Activity', 'Added', 'Replies', 'A reply written in the Inbox.'),
  chart('Activity', 'Changed', 'Inbox Filtered', 'The Inbox narrowed to one kind of row.', {
    rising: 'neutral',
  }),
  chart(
    'Activity',
    'Loaded',
    'Inbox Retried',
    'The Inbox failed to load and was asked for again.',
    {
      rising: 'bad',
    },
  ),
]);

const team = (action: string, title: string, blurb: string, rising?: 'neutral') =>
  chart('Team', action, title, blurb, rising ? { rising } : {});
export const TEAMS = stack('Teams', 'Teams and who is in them, and people kept in a team.', [
  team('Created', 'Teams Made', 'A team made.'),
  team('Joined', 'Teams Joined', 'Someone joined a team.'),
  team('Added', 'Added to Teams', 'A member invited, or a person moved into a team’s library.'),
  team('Shared', 'Team Links', 'A team’s invite link made, or a whole space shared.'),
  team('Changed', 'Teams Changed', 'A team, a role or an invite changed.', 'neutral'),
  team('Moved', 'Moved Within Teams', 'A person moved within a team or between two.', 'neutral'),
  team('Removed', 'Removed From Teams', 'A member, a link or a person taken out.', 'neutral'),
  team('Declined', 'Invites Declined', 'An invite turned down.', 'neutral'),
  team('Deleted', 'Teams Deleted', 'A team deleted.', 'neutral'),
]);

// ---- Visitors ----------------------------------------------------------------

export const RETURNING_VISITORS = chart(
  'Participant',
  'Returned',
  'Returning Visitors',
  'Browsers back on a later day than their first visit, counted once a day.',
);

export const SIGN_UPS = chart('Session', 'SignedUp', 'Sign-Ups', 'New to livemanage.');
export const ACCOUNT_ACTIVITY = stack(
  'Account Activity',
  'First sign-ins, later ones, sign-outs and accounts deleted.',
  [
    SIGN_UPS,
    chart('Session', 'SignedIn', 'Sign-Ins', 'Somebody known signed in again.'),
    chart('Session', 'SignedOut', 'Sign-Outs', 'Somebody signed out.', { rising: 'neutral' }),
    chart('Session', 'Deleted', 'Accounts Deleted', 'An account and all of its data deleted.', {
      rising: 'bad',
    }),
  ],
  { headline: SIGN_UPS, rising: 'neutral' },
);

const PAGE_WORDS: Record<PageViewApp, string> = {
  Marketing: 'The landing page, features, comparisons, FAQ and legal pages.',
  Live: 'The Explorer, a new person, sign-in and people’s own files, which all count as one page.',
  Help: 'The help centre.',
  Dashboard: 'This page.',
  Community: 'The Community.',
};
export const PAGE_VIEWS_BY_APP = stack(
  'Page Views by App',
  'Every page viewed, split by the part of the site that serves it.',
  (Object.keys(PAGE_WORDS) as PageViewApp[]).map((app) =>
    chart('Page', 'View', app, PAGE_WORDS[app], {
      typeIn: (type) => type !== null && pageViewApp(type) === app,
    }),
  ),
  { seeAlso: { tab: 'pages', label: 'See Every Page on the Pages Tab' } },
);

const CTA_PEOPLE = chart(
  'Cta',
  'Created',
  'People From CTAs',
  'Arrivals that went on to add a person.',
);
export const CALLS_TO_ACTION = stack(
  'Calls to Action',
  'How the public pages turn visitors into people who use livemanage.',
  [
    chart('Cta', 'Opened', 'CTA Arrivals', 'A call to action followed to the New Person page.'),
    CTA_PEOPLE,
  ],
  {
    headline: CTA_PEOPLE,
    seeAlso: { tab: 'pages', label: 'See the Landing Funnel on the Pages Tab' },
  },
);

// ---- Community, which holds livemanage's starters ----------------------------

const community = (action: string, title: string, blurb: string, rising?: 'bad' | 'neutral') =>
  chart('Community', action, title, blurb, rising ? { rising } : {});
const COMMUNITY_POSTS_SHARED = community(
  'Published',
  'Posts Shared',
  'Always none from livemanage: a person can’t be published.',
);
const COMMUNITY_POSTS_OPENED = community('Opened', 'Posts Opened', 'A starter’s page opened.');
const COMMUNITY_LIKES = community('Liked', 'Likes', 'A starter liked.');
const COMMUNITY_COPIES = community('Copied', 'Copies Made', 'A person started from a starter.');
const COMMUNITY_SEARCHES = community('Searched', 'Searches', 'A search. Never what was typed.');
const COMMUNITY_FILTERS = community(
  'Selected',
  'Filters Picked',
  'The gallery narrowed or sorted.',
);
const COMMUNITY_REPORTS = community('Reported', 'Posts Reported', 'A post reported.', 'bad');
export const COMMUNITY = {
  COMMUNITY_POSTS_SHARED,
  COMMUNITY_POSTS_OPENED,
  COMMUNITY_LIKES,
  COMMUNITY_COPIES,
  COMMUNITY_SEARCHES,
  COMMUNITY_FILTERS,
  COMMUNITY_REPORTS,
  COMMUNITY_PUBLISHING: stack('Community Publishing', 'Posts shared and taken down.', [
    COMMUNITY_POSTS_SHARED,
    community('Removed', 'Posts Removed', 'A post taken down by whoever shared it.', 'neutral'),
  ]),
  COMMUNITY_ENGAGEMENT: stack('Community Engagement', 'Starters opened, liked and used.', [
    COMMUNITY_POSTS_OPENED,
    COMMUNITY_LIKES,
    community('Unliked', 'Likes Taken Back', 'A like taken back.', 'neutral'),
    COMMUNITY_COPIES,
  ]),
  COMMUNITY_DISCOVERY: stack('Community Discovery', 'How people look for a starter.', [
    COMMUNITY_SEARCHES,
    COMMUNITY_FILTERS,
  ]),
  COMMUNITY_MODERATION: stack('Community Reports', 'Posts reported.', [COMMUNITY_REPORTS], {
    rising: 'bad',
  }),
};

// ---- Connections -------------------------------------------------------------

export const MCP_TOOL_CALLS = chart(
  'Mcp',
  'Used',
  'MCP Tool Calls',
  'An AI assistant used one of livemanage’s tools, by tool. Only calls that worked count.',
);
export const CLI_COMMANDS = chart(
  'Cli',
  'Used',
  'CLI Commands',
  'A livemanage command run in a terminal, by command. Never what it was given.',
);
export const API_TOKENS = stack('API Tokens', 'Tokens made and revoked.', [
  chart('Token', 'Created', 'Tokens Made', 'An API token made.'),
  chart('Token', 'Removed', 'Tokens Revoked', 'An API token revoked.', { rising: 'neutral' }),
]);

// ---- Emails ------------------------------------------------------------------

export const EMAIL_WORDS: Record<string, readonly [title: string, blurb: string]> = {
  CatchupSummary: [
    'Catchup Summaries',
    'A catchup’s agreed actions and shared notes, sent by a rule.',
  ],
  CatchupDue: ['Time for a Catchup', 'A keeper told it has been longer than usual.'],
  AutomationEmail: ['Automation Emails', 'Any other email a rule sends.'],
  PersonJoined: ['Links Used', 'An owner told that someone opened a person they shared.'],
  ActionAssigned: ['Actions Assigned', 'Someone told about an action given to them.'],
  AccessRequested: ['Access Requests', 'An owner told that someone asked to be let in.'],
  AccessGranted: ['Access Granted', 'Someone told they have been let in.'],
  AccountDeleted: ['Accounts Deleted', 'The confirmation after an account is deleted.'],
  Welcome: ['Welcome', 'The first email to a new account.'],
  Week1: ['Week 1', 'A week after signing up.'],
  Week2: ['Week 2', 'Two weeks after signing up.'],
  Activation: ['Activation', 'A new account with nothing in it yet.'],
  WinBack: ['Win-Back', 'An account that has gone quiet.'],
  TeamInvite: ['Team Invites', 'An invite to a team.'],
  TeamInviteReminder1: ['Invite Reminder, Day 1', 'A day after an unanswered invite.'],
  TeamInviteReminder2: ['Invite Reminder, Week 1', 'A week after an unanswered invite.'],
  TeamInviteReminder3: ['Invite Reminder, Week 3', 'Three weeks after an unanswered invite.'],
  InviteResponse: ['Invite Answers', 'A team’s admins told about an answer.'],
  TokenExpiring: ['Tokens Expiring', 'An API token close to its end.'],
};
export const EMAILS_SENT = stack(
  'Emails Sent',
  'Every email that left, by kind. Never who it went to or what it said.',
  Object.entries(EMAIL_WORDS).map(([type, [title, blurb]]) =>
    chart('Email', 'Sent', title, blurb, { types: [type], rising: 'neutral' }),
  ),
  { rising: 'neutral' },
);

// ---- Health and help ---------------------------------------------------------

export const FAILED_REQUESTS = chart(
  'Error',
  'Api',
  'Failed Requests',
  'Requests that failed for whoever made them, in the editor, a tool or a command.',
  { typeIn: (type) => !isServerCrash(type), rising: 'bad' },
);
export const SERVER_CRASHES = chart(
  'Error',
  'Api',
  'Server Crashes',
  'Crashes the server reported about itself. Most are a failed request too, so never add the two.',
  { typeIn: isServerCrash, rising: 'bad' },
);
export const CLIENT_EXCEPTIONS = chart(
  'Error',
  'Client',
  'Client Exceptions',
  'Errors nothing in the page handled.',
  { typeIn: (type) => !isRecovery(type), rising: 'bad' },
);
export const STALE_CHUNK_RELOADS = chart(
  'Error',
  'Client',
  'Stale Build Reloads',
  'A page left open across a release that reloaded itself instead of failing.',
  { typeIn: (type) => kindOf(type) === 'StaleChunkReload', rising: 'neutral' },
);
export const EXCEPTIONS = stack(
  'Exceptions',
  'Errors people met, the crashes behind them, and what the page recovered from.',
  [
    FAILED_REQUESTS,
    SERVER_CRASHES,
    CLIENT_EXCEPTIONS,
    STALE_CHUNK_RELOADS,
    chart(
      'Error',
      'Warning',
      'Warnings',
      'Something slow or missing that a person was carried past.',
      {
        rising: 'bad',
      },
    ),
  ],
  {
    headline: [FAILED_REQUESTS, CLIENT_EXCEPTIONS],
    rising: 'bad',
    seeAlso: { tab: 'exceptions', label: 'See Each Error on the Exceptions Tab' },
  },
);
export const LOAD_RECOVERY = stack(
  'Load Recovery',
  'The help centre’s Repair This Browser tool. A rising line means people are getting stuck.',
  [
    chart('UI', 'Copied', 'Diagnostics Copied', 'A report copied for support.', {
      typeIn: startsWith('Diagnostics'),
      rising: 'bad',
    }),
    chart(
      'UI',
      'Cleared',
      'Browser Repairs',
      'A browser’s livemanage settings and caches cleared.',
      {
        rising: 'bad',
      },
    ),
  ],
  { rising: 'bad' },
);

export const NEW_VERSION = stack('New Version Prompt', 'Pages left open across a release.', [
  chart('UI', 'Opened', 'Prompt Shown', 'A page offered the new version.', {
    types: ['NewVersionPrompt'],
    rising: 'neutral',
  }),
  chart('UI', 'Used', 'Reloaded', 'Reload pressed on the prompt.', { types: ['NewVersionPrompt'] }),
]);
export const TOURS = stack(
  'Onboarding Tours',
  'The Share dialog’s tour, started, finished or closed.',
  [
    chart('UI', 'Started', 'Tours Started', 'Show Me pressed.', { types: ['ShareTour'] }),
    chart('UI', 'Ended', 'Tours Finished', 'A tour run to its end.', {
      types: ['ShareTourCompleted'],
    }),
    chart('UI', 'Ended', 'Tours Closed Early', 'A tour closed before its end.', {
      types: ['ShareTourSkipped'],
      rising: 'neutral',
    }),
  ],
  { seeAlso: { tab: 'tours', label: 'See Each Tour on the Tours & Prompts Tab' } },
);
const MENU_TYPES = ['PhoneApps', 'ToolbarExplorer'];
export const MENUS_OPENED = chart(
  'UI',
  'Opened',
  'Menus Opened',
  'The Explorer or the apps menu.',
  {
    types: MENU_TYPES,
  },
);
export const HELP_FROM_EDITOR = chart(
  'UI',
  'Opened',
  'Help Opened in the App',
  'A help article followed from inside livemanage.',
  { typeIn: isHelpArticleType },
);

export const ARTICLE_VIEWS = chart('Help', 'View', 'Article Views', 'Help articles opened.');
export const HELP_METRICS = [
  ARTICLE_VIEWS,
  chart('Help', 'Helpful', 'Marked Helpful', 'Readers who said an article helped.'),
  chart('Help', 'Unhelpful', 'Marked Not Helpful', 'Readers who said it didn’t.', {
    rising: 'bad',
  }),
  chart('Help', 'Searched', 'Help Searches', 'Searches that found something.', {
    types: ['Results'],
  }),
  chart('Help', 'Searched', 'Dry Help Searches', 'Searches that found nothing.', {
    types: ['NoResults'],
    rising: 'bad',
  }),
  chart('Help', 'Changed', 'Help Scope Switches', 'Readers who moved between one app and all.'),
];
export const HELP_CENTRE = stack(
  'Help Centre',
  'Articles read, and whether they helped.',
  HELP_METRICS,
  {
    headline: ARTICLE_VIEWS,
    seeAlso: { tab: 'help', label: 'See Each Article on the Help Tab' },
  },
);

// ---- Settings ----------------------------------------------------------------

const isNotification = (type: string | null) => type !== null && /^Notif/.test(type);
const toggled = (title: string, blurb: string, typeIn: (type: string | null) => boolean) =>
  chart('UI', 'Toggled', title, blurb, { typeIn, rising: 'neutral' });
export const SETTINGS_METRICS = [
  toggled('Notifications', 'A kind of notification switched on or off.', isNotification),
  toggled(
    'Appearance',
    'Light, dark or automatic, or less motion.',
    (type) => type !== null && /^(Appearance|ReduceMotion)/.test(type),
  ),
  toggled(
    'Explorer',
    'The Home banner, or opening on the Explorer.',
    (type) => type !== null && /^(HomeBanner|AutoOpenExplorer)/.test(type),
  ),
  toggled('Suggestions', 'Suggestions of the next app.', startsWith('Suggestions')),
  toggled('Telemetry', 'These counts switched on or off.', isOneOf('TelemetryOn', 'TelemetryOff')),
];
export const SETTINGS_CHANGED = stack(
  'Settings Changed',
  'Settings changed, by kind.',
  SETTINGS_METRICS,
  {
    rising: 'neutral',
  },
);

// ---- Timings -----------------------------------------------------------------

const timing = (metric: string, title: string, blurb: string): TimingChart => ({
  ...chart('Timing', 'Measured', title, blurb, {
    typeIn: (type) => parseTimingType(type)?.metric === metric,
    rising: 'neutral',
  }),
  timing: metric,
});
const EDITOR_TIMING_WORDS: Partial<Record<string, readonly [string, string]>> = {
  DocumentLoad: ['Open a Person', 'From asking for a person to seeing them.'],
};
export const EDITOR_TIMING_CHARTS = EDITOR_TIMING_METRICS.flatMap((metric) => {
  const words = EDITOR_TIMING_WORDS[metric];
  return words ? [timing(metric, ...words)] : [];
});
const VITAL_WORDS = {
  Lcp: ['LCP', 'How long the main content took to show'],
  Inp: ['INP', 'How quickly the page answered a click, tap or key'],
  Cls: ['CLS', 'How much the page moved about while loading'],
} as const;
export const WEB_VITAL_CHARTS: TimingChart[] = WEB_VITAL_APPS.flatMap((app) =>
  WEB_VITALS.map((vital) => ({
    ...timing(
      webVitalMetric(vital, app),
      `${VITAL_WORDS[vital][0]} · ${app}`,
      `${VITAL_WORDS[vital][1]}, on ${app} pages.`,
    ),
    app,
    vital,
  })),
);
