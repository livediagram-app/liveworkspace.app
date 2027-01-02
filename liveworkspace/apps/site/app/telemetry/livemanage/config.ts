// livemanage.app's telemetry dashboard, as data (liveworkspace/docs/specs/008-telemetry/telemetry.md "The dashboard").
import {
  CTA_SOURCES,
  CTA_SURFACES,
  ctaSurfaceOf,
  ctaSurfaceOfPath,
  isCtaSource,
  pageViewApp,
  type TelemetryCategory,
} from '@livemanage/api-schema';
import { parseTimingType } from '@liveworkspace/api-schema/timing-telemetry';
import { communityCategories } from '@liveworkspace/community';
import type { Noun, TelemetryAppConfig } from '../_shared/app';
import { communityGroups } from '../_shared/community-groups';
import { createCtaFunnel } from '../_shared/cta-funnel';
import { createEventExplanation } from '../_shared/event-explanation';
import { INTRO_VIDEO } from '../_shared/intro-video';
import { ITEM_CALLS } from '../_shared/item-call-metrics';
import { isRetiredExplorerEvent } from '../_shared/retired-explorer';
import { SIGN_UPS_BY_SOURCE } from '../_shared/signup-sources';
import { SIGN_UP_SPLITS } from '../_shared/signup-splits';
import { SNAPSHOTS } from '../_shared/snapshot-walkthrough-metrics';
import { BY_ACTION, cliCommandSentence } from './event-explanations';
import * as M from './metric-catalogue';

const NOUN: Noun = { one: 'person', many: 'people', Title: 'Person' };

const CATEGORY_COLORS: Record<TelemetryCategory, string> = {
  Person: '#ca8a04',
  Record: '#0ea5e9',
  Review: '#8b5cf6',
  Reminder: '#f97316',
  Action: '#65a30d',
  Style: '#ec4899',
  File: '#06b6d4',
  Summary: '#e11d48',
  Ai: '#7c3aed',
  Document: '#0284c7',
  Intro: '#c026d3',
  Search: '#6366f1',
  UI: '#0891b2',
  Folder: '#a855f7',
  Session: '#64748b',
  Team: '#2563eb',
  Participant: '#dc2626',
  Help: '#14b8a6',
  Token: '#d946ef',
  Mcp: '#f43f5e',
  Cli: '#1e293b',
  Email: '#0d9488',
  Error: '#dc2626',
  Home: '#4f46e5',
  Activity: '#d97706',
  Page: '#9d174d',
  Cta: '#15803d',
  Trash: '#78716c',
  Explorer: '#155e75',
  Community: '#db2777',
  Agent: '#c2410c',
  Snapshot: '#a21caf',
  Timing: '#047857',
};

const FUNNEL = createCtaFunnel({
  surfaces: CTA_SURFACES,
  sources: CTA_SOURCES,
  isSource: isCtaSource,
  surfaceOf: ctaSurfaceOf,
  surfaceOfPath: ctaSurfaceOfPath,
  slotLabels: {
    Header: 'Header: Get Started',
    HeaderBlank: 'Header: Add a Person',
    Hero: 'Hero: Add a Person',
    Closing: 'Closing Band: Add a Person',
    Card: 'Footer Card: Add a Person',
  },
});

export const LIVEMANAGE: TelemetryAppConfig = {
  id: 'livemanage.app',
  name: 'livemanage',
  accent: '#f5c518',
  noun: NOUN,
  categoryColors: CATEGORY_COLORS,
  explain: createEventExplanation({
    name: 'livemanage',
    noun: NOUN,
    exact: {},
    byAction: BY_ACTION,
    apiOperations: {},
    cliCommandSentence,
    funnel: FUNNEL,
    parseTimingType,
  }),
  // How a sign-in was counted before its method was; the platform still counts it for older pages.
  isRetired: (category, action, type) =>
    (category === 'Session' && type === 'AlreadySignedIn') ||
    isRetiredExplorerEvent(category, action, type),
  funnel: FUNNEL,
  pageViews: { apps: ['Marketing', 'Live', 'Help', 'Dashboard', 'Community'], appOf: pageViewApp },
  community: {
    groups: communityGroups(M.COMMUNITY),
    categories: communityCategories('livemanage.app'),
  },
  dashboard: [
    {
      title: 'At a glance',
      metrics: [
        M.RETURNING_VISITORS,
        M.SIGN_UPS,
        M.PEOPLE_ADDED,
        M.CATCHUPS_FINISHED,
        M.ACTIONS_FINISHED,
        M.FAILED_REQUESTS,
      ],
    },
    { title: 'Visitors', metrics: [M.ACCOUNT_ACTIVITY, M.PAGE_VIEWS_BY_APP] },
    { title: 'People', metrics: [M.RECORDS_ADDED, M.FOLLOW_UP, M.REVIEWS, M.VIEWS_OPENED] },
    {
      title: 'Features',
      metrics: [
        M.AI_DRAFTS,
        M.CONNECTED_FILES,
        M.AUTOMATIONS,
        M.SUMMARIES_PREVIEWED,
        M.COPIES_AND_MOVES,
      ],
    },
    { title: 'Together', metrics: [M.SHARING, M.TEAMS, M.INBOX, M.EXPLORER] },
    { title: 'Connections', metrics: [M.MCP_TOOL_CALLS, M.CLI_COMMANDS] },
    { title: 'Health & support', metrics: [M.EXCEPTIONS, M.HELP_CENTRE, M.TOURS, M.EMAILS_SENT] },
  ],
  editing: {
    groups: [
      {
        title: 'More in the app',
        metrics: [
          M.STYLE_CHANGES,
          SNAPSHOTS,
          M.EDITOR_SEARCH,
          M.FOLDERS,
          M.TRASH,
          ITEM_CALLS,
          M.MENUS_OPENED,
          M.AI_SETTINGS,
        ],
      },
    ],
    exportFormats: 'Which formats people leave in: a livemanage file, or Markdown',
    aiOptIn: false,
  },
  palette: { tabs: {}, aliases: {} },
  canvasStyles: false,
  settings: [
    { title: 'All settings', metrics: [M.SETTINGS_CHANGED] },
    { title: 'By kind', metrics: M.SETTINGS_METRICS },
  ],
  isNonThemePick: () => false,
  teamwork: {
    key: 'teamwork',
    title: 'Sharing & Teams',
    intro: 'Share links and teams. A person is private until someone shares them',
    groups: [{ title: 'Sharing and teams', metrics: [M.SHARING, M.TEAMS] }],
  },
  connections: {
    intro: 'API tokens, beside the MCP and CLI on the Dashboard',
    groups: [{ title: 'Connections', metrics: [M.API_TOKENS] }],
  },
  pages: [
    { title: 'Sign-ups by source', metrics: [SIGN_UPS_BY_SOURCE] },
    { title: 'Sign-in methods and new visitors', metrics: SIGN_UP_SPLITS },
    { title: 'Calls to action', metrics: [M.CALLS_TO_ACTION] },
    { title: 'Intro video', metrics: [INTRO_VIDEO] },
  ],
  help: {
    groups: [{ title: 'Help engagement', metrics: [...M.HELP_METRICS, M.HELP_FROM_EDITOR] }],
  },
  tours: {
    intro: 'Each guided tour from offer to finish, and the one-off prompts',
    groups: [{ title: 'Tours and prompts', metrics: [...M.TOURS.members, M.NEW_VERSION] }],
  },
  exceptions: {
    groups: [
      {
        title: 'Error volume',
        metrics: [M.FAILED_REQUESTS, M.SERVER_CRASHES, M.CLIENT_EXCEPTIONS, M.STALE_CHUNK_RELOADS],
      },
    ],
    recovery: [{ title: 'Recovery', metrics: [M.LOAD_RECOVERY] }],
    warningExample: 'an account that was slow to answer',
  },
  timings: { editor: M.EDITOR_TIMING_CHARTS, vitals: M.WEB_VITAL_CHARTS },
};
