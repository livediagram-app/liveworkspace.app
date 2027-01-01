// livesites's ready-made rules (docs/specs/013-workspace/automations.md "Templates"; blueprint automations.md
// "Editor"): the Templates gallery of the Automations screen, by category. Each builds a rule over the open site,
// leaving empty what is the person's to pick (a connection), which the screen marks until it is picked. Pure: a
// template's id is its telemetry type (`UI·Opened·AutomationTemplate.<id>`), so each stays short.

import type { AutomationTemplatePickAt } from '@liveworkspace/automations';
import type { ItemPick, ItemRuleBody, ItemTemplate } from '@liveworkspace/automations/item';
import { AGENT_CHANGED_EVENT, APPROVAL_GIVEN_EVENT } from '@liveworkspace/automations/item';
import { DAY_MS, dayKey } from '@liveworkspace/automations';
import { closedWords, HOLIDAY_NAME, timedRule } from './holiday-rules';
import { ANSWER, ANSWER_CARD, CONTACT_ANSWERED, NOT_REPLIED } from './enquiries';
import { answerEmail, ownerEmail } from './form-rules';
import { CHANGE_PART } from './timed';
import {
  CHANGES_WAITING,
  CONNECTED_CHANGED,
  PUBLISH_FAILED,
  PUBLISH_SITE,
  SHOW_SECTION,
  SITE_PROBLEMS,
  SITE_PUBLISHED,
  SITE_UNPUBLISHED,
} from './website';

/** The gallery's sections, in order. */
export const TEMPLATE_CATEGORIES = [
  { id: 'website', name: 'Run the Website' },
  { id: 'enquiries', name: 'Answer Enquiries' },
  { id: 'feedback', name: 'Feedback and Handoff' },
  { id: 'loop', name: 'Stay in the Loop' },
  { id: 'safe', name: 'Keep It Safe' },
  { id: 'library', name: 'Agents' },
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]['id'];

type Part = ItemRuleBody['trigger'];

// A rule of one trigger and these steps, with no conditions, in the person's time zone.
const rule = (name: string, trigger: Part, steps: Part[], timeZone: string): ItemRuleBody => ({
  name,
  trigger,
  conditions: [],
  steps,
  chain: false,
  timeZone,
});

const toOwner = (subject: string, body: string): Part => ({
  kind: 'email',
  to: { owner: true },
  subject,
  body,
});

// A Slack message through a connection the person picks.
const toSlack = (text: string): Part => ({ kind: 'notify', via: 'slack', webhook: '', text });

type Picks = AutomationTemplatePickAt<ItemPick>[];
const slackPick = (step: number): Picks => [{ path: `steps.${step}`, pick: 'connection' }];

type Template = ItemTemplate<string, TemplateCategory>;

const publish: Part = { kind: PUBLISH_SITE };
// A day that many from now, as an offer's dates start before the person picks theirs.
const dayIn = (days: number): string => dayKey(Math.floor(Date.now() / DAY_MS) + days);

const template = (
  id: string,
  category: TemplateCategory,
  name: string,
  description: string,
  trigger: Part,
  steps: Part[],
  picks: Picks,
  conditions: Part[] = [],
): Template => ({
  id,
  name,
  description,
  category,
  // A fresh body each opening: the builder edits what it is handed.
  build: ({ timeZone }) => ({
    body: {
      ...rule(name, structuredClone(trigger), structuredClone(steps), timeZone),
      conditions: structuredClone(conditions),
    },
    picks: picks.map((p) => ({ ...p })),
  }),
});

/** Every template, in the spec's order; the gallery groups them by category. */
export const SITE_TEMPLATES: readonly Template[] = [
  template(
    'publish-friday',
    'website',
    'Publish Every Friday',
    'Every Friday at 5 pm, publish what has changed, as long as no check would stop it.',
    { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
    [publish],
    [],
    [{ kind: SITE_UNPUBLISHED }, { kind: SITE_PROBLEMS, not: true }],
  ),
  template(
    'republish-content',
    'website',
    'Republish When an Article Changes',
    'Five minutes after someone finishes editing what the site shows, publish it.',
    { kind: CONNECTED_CHANGED },
    [publish],
    [],
  ),
  template(
    'publish-approved',
    'website',
    'Publish When Approved',
    'When everyone asked has approved the site, publish it.',
    { kind: APPROVAL_GIVEN_EVENT },
    [publish],
    [],
  ),
  template(
    'tell-me-live',
    'website',
    'Tell Me When It’s Live',
    'When the site is published, email the owner the link and what changed.',
    { kind: SITE_PUBLISHED },
    [
      toOwner(
        '{{item.name}} is live',
        '{{person}} published {{item.name}}.\n\nWhat changed: {{site.changes}}\n\nSee it: {{site.address}}',
      ),
    ],
    [],
  ),
  template(
    'publish-failed',
    'website',
    'Tell Slack When a Publish Fails',
    'When a publish is stopped, post why to Slack. The live site stays as it was.',
    { kind: PUBLISH_FAILED },
    [
      toSlack(
        'A publish of {{item.name}} was stopped: {{site.problems}} The live site is as it was. {{item.url}}',
      ),
    ],
    slackPick(0),
  ),
  template(
    'changes-waiting',
    'website',
    'Remind Me About Unpublished Changes',
    'When changes have waited a week to be published, email the owner what they are.',
    { kind: CHANGES_WAITING, days: 7, at: '09:00' },
    [
      toOwner(
        '{{item.name}} has changes nobody has published',
        'They have waited a week: {{site.changes}}\n\nPublish them from the site: {{item.url}}',
      ),
    ],
    [],
  ),
  {
    id: 'offer-dates',
    name: 'Put an Offer Up and Take It Down',
    description: 'Show a section from one day to another. Only that section goes live.',
    category: 'website',
    build: ({ timeZone }) => ({
      body: rule(
        'Put an Offer Up and Take It Down',
        {
          kind: 'on_date',
          on: dayIn(1),
          at: '09:00',
          until: { on: dayIn(15), at: '09:00' },
        },
        [{ kind: SHOW_SECTION, section: '', show: true, live: true }],
        timeZone,
      ),
      picks: [],
    }),
  },
  // Opened in its own window, with the page in it (apps/live components/timed); in the builder, the same rule.
  {
    id: 'holidays',
    name: HOLIDAY_NAME,
    description:
      'A notice goes up on one date and comes down on another. Your page goes back to how it was.',
    category: 'website',
    build: ({ timeZone }) => {
      const from = { on: dayIn(7), at: '09:00' };
      const until = { on: dayIn(23), at: '07:00' };
      const notice = { words: closedWords(from, until) };
      return {
        body: timedRule(
          HOLIDAY_NAME,
          { from, until, yearly: true, notice, parts: [] },
          { timeZone, rules: [] },
        ),
        picks: [],
      };
    },
  },
  {
    id: 'sale',
    name: 'Sale or Offer',
    description:
      'Put a sale across the top of every page for set dates. Change a price too by adding a step.',
    category: 'website',
    build: ({ timeZone }) => ({
      body: timedRule(
        'Sale or Offer',
        {
          from: { on: dayIn(1), at: '09:00' },
          until: { on: dayIn(8), at: '23:45' },
          yearly: false,
          notice: { words: '20% off everything this week.' },
          parts: [],
        },
        { timeZone, rules: [] },
      ),
      picks: [],
    }),
  },
  template(
    'event-finished',
    'website',
    'Event Finished',
    'When the day has passed, change Book Now to See You Next Year. Pick the button it changes.',
    { kind: 'on_date', on: dayIn(1), at: '23:00' },
    [{ kind: CHANGE_PART, section: '', node: '', text: 'See You Next Year', link: null }],
    [],
  ),
  template(
    'update-from-plan',
    'website',
    'Update From a Plan',
    'When a card the site shows moves to Sold Out, change words on the page. Pick the words it changes.',
    { kind: CONNECTED_CHANGED, moves: { to: 'Sold Out' } },
    [{ kind: CHANGE_PART, section: '', node: '', text: 'Sold Out' }],
    [],
  ),
  template(
    'enquiry-email',
    'enquiries',
    'Email Me Each Enquiry',
    'When someone sends a contact form, email the owner every answer. Replying writes to the visitor.',
    { kind: CONTACT_ANSWERED },
    [ownerEmail()],
    [],
  ),
  template(
    'enquiry-card',
    'enquiries',
    'Make Each Enquiry a Card',
    'When someone sends a contact form, make a card in a plan with each answer in its own field.',
    { kind: CONTACT_ANSWERED },
    [{ kind: ANSWER_CARD, planId: '', cardTypeId: '', status: '' }],
    [],
  ),
  template(
    'enquiry-slack',
    'enquiries',
    'Enquiries to Slack',
    'When someone sends a contact form, post every answer to Slack.',
    { kind: CONTACT_ANSWERED },
    [toSlack('New message from {{item.name}}\n\n{{answer.all}}')],
    slackPick(0),
  ),
  template(
    'enquiry-person',
    'enquiries',
    'Right Person for Each Enquiry',
    'When an answer mentions a wedding, email one person. Everything else goes to the owner.',
    { kind: CONTACT_ANSWERED },
    [
      {
        kind: 'if',
        conditions: [{ kind: ANSWER, field: 'all', op: 'contains', text: 'wedding' }],
        then: [answerEmail({ person: '' })],
        else: [ownerEmail()],
      },
    ],
    [{ path: 'steps.0.then.0', pick: 'person' }],
  ),
  template(
    'enquiry-follow',
    'enquiries',
    'Follow Up if Nobody Has Replied',
    'Two days after an enquiry, remind the owner if nobody has marked it as replied.',
    { kind: CONTACT_ANSWERED },
    [
      { kind: 'wait', hours: 48 },
      {
        ...ownerEmail(),
        subject: 'Nobody has replied to this yet',
        body: 'It came two days ago.\n\n{{answer.all}}',
      },
    ],
    [],
    [{ kind: NOT_REPLIED }],
  ),
  template(
    'feedback-slack',
    'feedback',
    'Feedback to Slack',
    'When someone comments, post what they said and on which tab to Slack.',
    { kind: 'comment_added' },
    [toSlack('{{person}} on {{tab.name}}: {{comment}}')],
    slackPick(0),
  ),
  template(
    'feedback-done',
    'feedback',
    'Feedback Addressed',
    'When the last open thread on a tab is resolved, email the owner that the feedback is addressed.',
    { kind: 'threads_resolved' },
    [
      toOwner(
        'Feedback on {{tab.name}} is addressed',
        'Every thread on {{tab.name}} is resolved. Have a look: {{tab.url}}',
      ),
    ],
    [],
  ),
  template(
    'ready-for-build',
    'feedback',
    'Ready for Build',
    'Run it by hand when a site is ready: take a snapshot for the handoff and post the link to Slack.',
    { kind: 'manual' },
    [
      { kind: 'take_snapshot', name: 'Handoff {{now.date}}' },
      toSlack('{{item.name}} is ready for build: {{item.url}}'),
    ],
    slackPick(1),
  ),
  template(
    'slack-on-change',
    'loop',
    'Tell Slack When This Changes',
    'When someone has been editing and then stops for half an hour, post to Slack.',
    { kind: 'edited', minutes: 30 },
    [toSlack('{{tab.name}} in {{item.name}} was changed: {{tab.url}}')],
    slackPick(0),
  ),
  template(
    'snapshot-friday',
    'safe',
    'Snapshot Every Friday',
    'Every Friday at 5 pm, take a snapshot of the whole site named for the week.',
    { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
    [{ kind: 'take_snapshot', name: 'Week of {{now.date}}' }],
    [],
  ),
  template(
    'weekly-summary',
    'loop',
    'Weekly Summary by Email',
    'Every Friday at 4 pm, summarise the site with AI and email the owner the summary.',
    { kind: 'scheduled', every: 'week', days: [5], at: '16:00' },
    [
      { kind: 'ai', task: 'summarise' },
      toOwner('This week in {{item.name}}', '{{summary}}\n\n{{item.url}}'),
    ],
    [],
  ),
  template(
    'agent-edits',
    'library',
    'Tell Me When an Agent Edits',
    'When an agent changes the site through the MCP server, the CLI or the API, email the owner.',
    { kind: AGENT_CHANGED_EVENT },
    [
      toOwner(
        '{{person}} changed {{item.name}}',
        '{{person}} made changes to {{item.name}}. Have a look: {{item.url}}',
      ),
    ],
    [],
  ),
  template(
    'still-current',
    'safe',
    'Is This Still Current?',
    'When nothing has changed for 90 days, ask the owner to check the site is still current.',
    { kind: 'not_edited', days: 90, at: '09:00' },
    [
      toOwner(
        'Is {{item.name}} still current?',
        'Nobody has changed {{item.name}} for 90 days. Have a look: {{item.url}}',
      ),
    ],
    [],
  ),
  template(
    'access-slack',
    'loop',
    'Access Requests to Slack',
    'When someone asks for access, post to Slack so an owner can let them in.',
    { kind: 'access_requested' },
    [toSlack('{{person}} asked for access to {{item.name}}: {{item.url}}')],
    slackPick(0),
  ),
];
