// The only words livepeople's telemetry can say (livepeople/docs/specs/017-telemetry/telemetry.md). Stricter than the
// shared check: the types of the events about a person's file are a closed list too, so a name can never be one.
import { isTimingType } from '@liveworkspace/api-schema/timing-telemetry';
import { telemetryEventCheck } from '@liveworkspace/telemetry';
import { isCtaSource } from './cta-sources';
import { isValidPageViewPath } from './page-views';

/** The events about a file, each with every type it can carry. None says how someone is doing or how they were rated. */
const FILE_EVENTS = {
  Person: [
    'Typed',
    'Team',
    'Blank',
    'Timeline',
    'Year',
    'Performance',
    'Journeys',
    'Files',
    'Actions',
    'Details',
    'Wide',
  ],
  Record: [
    'Catchup',
    'Performance',
    'Meeting',
    'Comment',
    'Journey',
    'Action',
    'Draft',
    'Finished',
  ],
  Review: ['Draft', 'InProgress', 'Completed', 'Scale'],
  Reminder: ['Ticked', 'MovedOn'],
  Action: ['Finished', 'Reopened', 'Assigned', 'List', 'Step'],
  Style: ['Colour', 'Backdrop'],
  File: ['Connected', 'Created'],
  Summary: ['Preview', 'SetUp', 'Off'],
  Ai: ['Prepare', 'Notes', 'Review', 'Field', 'Journey'],
} as const satisfies Record<string, readonly string[]>;

export type FileEventCategory = keyof typeof FILE_EVENTS;

export const TELEMETRY_CATEGORIES = [
  ...(Object.keys(FILE_EVENTS) as FileEventCategory[]),
  // Every app's own, sent by the shared packages.
  'Document',
  'Intro',
  'Search',
  'UI',
  'Folder',
  'Session',
  'Team',
  'Participant',
  'Help',
  'Token',
  'Mcp',
  'Cli',
  'Email',
  'Error',
  'Home',
  'Activity',
  'Page',
  'Cta',
  'Trash',
  'Explorer',
  'Community',
  'Agent',
  'Snapshot',
  'Timing',
] as const;
export type TelemetryCategory = (typeof TELEMETRY_CATEGORIES)[number];

export const TELEMETRY_ACTIONS = [
  'Created',
  'Deleted',
  'Added',
  'Removed',
  'Changed',
  'Opened',
  'Closed',
  'Selected',
  'Toggled',
  'Copied',
  'Exported',
  'Imported',
  'Shared',
  'Joined',
  'Declined',
  'Used',
  'Renamed',
  'Moved',
  'Loaded',
  'Searched',
  'Cleared',
  'Restored',
  'Resolved',
  'SignedIn',
  'SignedUp',
  'SignedOut',
  'Attributed',
  'Judged',
  'Returned',
  'Started',
  'Ended',
  'Played',
  'Refused',
  'View',
  'Helpful',
  'Unhelpful',
  'Sent',
  'Api',
  'Client',
  'Warning',
  'Measured',
  'Published',
  'Liked',
  'Unliked',
  'Reported',
  'Tested',
  'Ran',
  'Applied',
  'Reverted',
  'Viewed',
  'Present',
] as const;
export type TelemetryAction = (typeof TELEMETRY_ACTIONS)[number];

export type TelemetryEvent = {
  category: TelemetryCategory;
  action: TelemetryAction;
  type?: string | null;
};

const isShared = telemetryEventCheck({
  categories: TELEMETRY_CATEGORIES,
  actions: TELEMETRY_ACTIONS,
  isValidPageViewPath,
  isCtaSource,
  isTimingType,
});

export function isValidTelemetryEvent(value: unknown): value is TelemetryEvent {
  if (!isShared(value)) return false;
  const types: readonly string[] | undefined = FILE_EVENTS[value.category as FileEventCategory];
  return !types || !value.type || types.includes(value.type);
}
