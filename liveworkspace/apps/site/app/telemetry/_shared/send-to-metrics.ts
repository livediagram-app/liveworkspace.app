// Send To's charts and sentences (liveworkspace/docs/specs/004-index/send-to.md "Telemetry"), defined once for every
// app: its dialog is shared (packages/workbench src/components/send-to), so the events are the same in each app, sent
// under that app's own name through the workbench's `track`. The type is the feature's, never a selection, a
// document or any words. The Plan and Knowledge Base tiles go on to their own pickers, which count themselves.

import type { Metric, MetricStack } from './metric-series';

const SEND_TO_OPENED: Metric = {
  category: 'UI',
  action: 'Opened',
  type: 'SendTo',
  title: 'Send To Opened',
  blurb:
    'The Send To dialog opened, from the element menu, the selection menu or a read-only toolbar.',
};

const SEND_TO_DOCUMENT_OPENED: Metric = {
  category: 'UI',
  action: 'Opened',
  type: 'SendToDocument',
  title: 'Slide Deck or Infographic Chosen',
  blurb: 'Slide Deck or Infographic chosen in Send To: the step showing what goes to AI.',
};

const SEND_TO_DOCUMENT_CREATED: Metric = {
  category: 'UI',
  action: 'Created',
  type: 'SendToDocument',
  title: 'Documents Made to Draft',
  blurb:
    'A new livedocuments deck or infographic made from a selection, opened to be drafted by AI.',
};

const SEND_TO_DOCUMENT_REFUSED: Metric = {
  category: 'UI',
  action: 'Refused',
  type: 'SendToDocument',
  title: 'Documents Refused',
  blurb:
    'A deck or an infographic not made: too many at once, signed out, the source gone, or livedocuments out of reach.',
  rising: 'bad',
};

export const SEND_TO: MetricStack = {
  stack: true,
  title: 'Send To',
  blurb:
    'Selections taken to another app: how often Send To opens, how often a deck or an infographic is chosen, and how many are made or refused.',
  headline: SEND_TO_DOCUMENT_CREATED,
  members: [
    SEND_TO_OPENED,
    SEND_TO_DOCUMENT_OPENED,
    SEND_TO_DOCUMENT_CREATED,
    SEND_TO_DOCUMENT_REFUSED,
  ],
};

// The sentences, in the `Category|Action|Type` shape each app's EXACT explanation table takes.
export const SEND_TO_EXACT: Readonly<Record<string, string>> = {
  'UI|Opened|SendTo': 'Someone opened Send To to take what they picked to another app.',
  'UI|Opened|SendToDocument':
    'Someone chose Slide Deck or Infographic in Send To, to have AI draft one from their selection.',
  'UI|Created|SendToDocument':
    'A new deck or infographic was made from a selection and opened in livedocuments to be drafted.',
  'UI|Refused|SendToDocument': 'A deck or an infographic from a selection could not be made.',
};
