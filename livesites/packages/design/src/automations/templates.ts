// livesites's ready-made rules (docs/specs/013-workspace/automations.md "Templates"; blueprint automations.md
// "Templates"): the thirty-five of the Templates gallery, by group, in the spec's order. Each builds an ordinary rule
// over the open site, says what it asks (its questions name the part of the rule they fill) and what it needs set up
// first. Pure: a template's id is its telemetry type (`UI·Opened·AutomationTemplate.<id>`), so each stays short.

import { addDays, DAY_MS, dayKey, type AutomationOnDate } from '@liveworkspace/automations';
import {
  AGENT_CHANGED_EVENT,
  APPROVAL_GIVEN_EVENT,
  itemPicks,
  type ItemPart,
  type ItemQuestion,
  type ItemRuleBody,
  type ItemTemplate,
  type ItemTemplateItem,
} from '@liveworkspace/automations/item';
import { ANSWER, ANSWER_CARD, CONTACT_ANSWERED, NOT_REPLIED } from './enquiries';
import { answerEmail, ownerEmail } from './form-rules';
import { closedWords, HOLIDAY_NAME } from './holiday-rules';
import type { TemplateCategory } from './template-categories';
import { CHANGE_PART, PUT_BACK, SHOW_NOTICE, type ShowNotice } from './timed';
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

type Template = ItemTemplate<string, TemplateCategory>;
type Made = { trigger: ItemPart; conditions?: ItemPart[]; steps: ItemPart[] };
type More = Pick<Template, 'words' | 'questions' | 'needs' | 'follow'>;

// A fresh rule each opening: what sets one up edits what it is handed.
const template = (
  id: string,
  category: TemplateCategory,
  name: string,
  description: string,
  make: (item: ItemTemplateItem) => Made,
  more: More = {},
): Template => ({
  id,
  name,
  description,
  category,
  ...more,
  build: (item) => {
    const { trigger, conditions = [], steps } = make(item);
    const body: ItemRuleBody = {
      name,
      trigger,
      conditions,
      steps,
      chain: false,
      timeZone: item.timeZone,
    };
    return { body, picks: itemPicks(body) };
  },
});

// ---- Steps and triggers ----------------------------------------------------------------------------------------------

const publish = (): ItemPart => ({ kind: PUBLISH_SITE });
const toOwner = (subject: string, body: string): ItemPart => ({
  kind: 'email',
  to: { owner: true },
  subject,
  body,
});
// Through a channel the person picks, Slack's or Teams'.
const toChannel = (text: string): ItemPart => ({ kind: 'notify', via: 'slack', webhook: '', text });
// Yourself, until someone says otherwise: the first of the site's people is whoever is looking.
const me = (item: ItemTemplateItem): { person: string }[] => [{ person: item.people[0]?.id ?? '' }];
// As many as one Notify tells.
const TOLD_MAX = 10;
const everyone = (item: ItemTemplateItem): { person: string }[] =>
  item.people.length > 0 ? item.people.slice(0, TOLD_MAX).map((p) => ({ person: p.id })) : me(item);
const tell = (to: { person: string }[], text: string): ItemPart => ({
  kind: 'inbox_notice',
  to,
  text,
});
const summarise = (): ItemPart => ({ kind: 'ai', task: 'summarise' });
const inApp = (app: string) => ({ app, item: '', title: '' });
const weekly = (at: string): ItemPart => ({ kind: 'scheduled', every: 'week', days: [5], at });
const daily = (at: string): ItemPart => ({ kind: 'scheduled', every: 'day', at });
const part = (over: object): ItemPart => ({ kind: CHANGE_PART, section: '', node: '', ...over });

const today = (): string => dayKey(Math.floor(Date.now() / DAY_MS));
/** The next day of the year that is `monthDay` ("12-24"), never today. */
export const nextDayOfYear = (monthDay: string, now = today()): string => {
  const year = Number(now.slice(0, 4));
  const day = `${year}-${monthDay}`;
  return day > now ? day : `${year + 1}-${monthDay}`;
};
const between = (
  from: { on: string; at: string },
  until: { on: string; at: string },
  yearly: boolean,
): ItemPart => ({
  kind: 'on_date',
  ...from,
  until,
  ...(yearly ? { yearly: true } : {}),
});

// ---- What each asks --------------------------------------------------------------------------------------------------

const ask = (
  id: string,
  kind: string,
  label: string,
  at: string,
  sets: readonly string[],
  optional = false,
): ItemQuestion => ({ id, kind, label, at, sets, ...(optional ? { optional: true } : {}) });
const day = ask('when', 'when', 'Which day and time?', 'trigger', ['days', 'at']);
const clock = ask('time', 'time', 'What time?', 'trigger', ['at']);
const dates = ask('dates', 'dates', 'From when until when?', 'trigger', [
  'on',
  'at',
  'until',
  'yearly',
]);
const channel = (at: string) => ask('channel', 'channel', 'Which channel?', at, ['via', 'webhook']);
const people = (at: string) => ask('who', 'people', 'Who should be told?', at, ['to']);
const plan = (at: string) =>
  ask('plan', 'plan', 'Which plan and column?', at, ['target', 'board', 'column']);

const SLACK = ['channel', 'message', 'post', 'chat', 'teams', 'microsoft'];
const FORM = ['form', 'contact', 'message', 'lead', 'order', 'booking', 'customer', 'question'];
const SHUT = ['holiday', 'shut', 'christmas', 'easter', 'closure', 'away', 'vacation', 'bank'];

/** Every template, in the spec's order; the gallery groups them by category. */
export const SITE_TEMPLATES: readonly Template[] = [
  // ---- Publishing ----
  template(
    'publish-friday',
    'publishing',
    'Publish Every Friday',
    'Your week’s changes go live on Friday at five, if nothing is wrong.',
    () => ({
      trigger: weekly('17:00'),
      conditions: [{ kind: SITE_UNPUBLISHED }, { kind: SITE_PROBLEMS, not: true }],
      steps: [publish()],
    }),
    { words: ['schedule', 'weekly', 'automatic', 'later'], questions: [day] },
  ),
  template(
    'publish-approved',
    'publishing',
    'Publish When Approved',
    'The site goes live the moment someone you trust says yes.',
    () => ({
      trigger: { kind: APPROVAL_GIVEN_EVENT },
      conditions: [{ kind: 'who', who: [{ person: '' }] }],
      steps: [publish()],
    }),
    {
      words: ['approval', 'sign', 'review', 'client', 'boss'],
      questions: [ask('who', 'approver', 'Whose approval?', 'conditions.0', ['who'], true)],
    },
  ),
  template(
    'tell-me-live',
    'publishing',
    'Tell Me When It’s Live',
    'You get an email with the address and what changed.',
    () => ({
      trigger: { kind: SITE_PUBLISHED },
      steps: [
        toOwner(
          '{{item.name}} is live',
          '{{person}} published {{item.name}}.\n\nWhat changed: {{site.changes}}\n\nSee it: {{site.address}}',
        ),
      ],
    }),
    { words: ['notify', 'published', 'launch'] },
  ),
  template(
    'changes-waiting',
    'publishing',
    'Remind Me About Unpublished Changes',
    'A nudge when edits have waited a week, so they aren’t forgotten.',
    () => ({
      trigger: { kind: CHANGES_WAITING, days: 7, at: '09:00' },
      steps: [
        toOwner(
          '{{item.name}} has changes nobody has published',
          'These have been waiting: {{site.changes}}\n\nPublish them from the site: {{item.url}}',
        ),
      ],
    }),
    {
      words: ['reminder', 'forgot', 'draft', 'waiting'],
      questions: [ask('days', 'days', 'After how many days?', 'trigger', ['days'])],
    },
  ),
  template(
    'publish-tell',
    'publishing',
    'Publish and Tell Everyone',
    'One press keeps a snapshot, publishes, and tells the team what’s new.',
    (item) => ({
      trigger: { kind: 'manual' },
      steps: [
        { kind: 'take_snapshot', name: 'Before publishing {{now.date}}' },
        publish(),
        tell(everyone(item), '{{item.name}} is live. What’s new: {{site.changes}}'),
      ],
    }),
    { words: ['button', 'hand', 'announce', 'backup'], questions: [people('steps.2')] },
  ),
  template(
    'publish-webhook',
    'publishing',
    'Publish From Another Tool',
    'Something you already use can tell the site to go live.',
    () => ({ trigger: { kind: 'incoming_webhook' }, steps: [publish()] }),
    { words: ['webhook', 'api', 'zapier', 'make', 'developer', 'deploy'] },
  ),

  // ---- Enquiries ----
  template(
    'enquiry-email',
    'enquiries',
    'Email Me Each Enquiry',
    'When someone fills in your form, what they wrote lands in your inbox.',
    () => ({ trigger: { kind: CONTACT_ANSWERED }, steps: [ownerEmail()] }),
    { words: [...FORM, 'notify'], needs: ['form'] },
  ),
  template(
    'enquiry-card',
    'enquiries',
    'Make Each Enquiry a Card',
    'Every enquiry becomes a card on your plan, so none is forgotten.',
    () => ({
      trigger: { kind: CONTACT_ANSWERED },
      steps: [{ kind: ANSWER_CARD, planId: '', cardTypeId: '', status: '' }],
    }),
    {
      words: [...FORM, 'board', 'crm', 'track', 'liveplanner'],
      needs: ['form'],
      questions: [
        ask('plan', 'answer_plan', 'Which plan and column?', 'steps.0', [
          'planId',
          'cardTypeId',
          'status',
        ]),
      ],
    },
  ),
  template(
    'enquiry-slack',
    'enquiries',
    'Enquiries to Slack',
    'Each enquiry is posted in a channel, so whoever is free can answer.',
    () => ({
      trigger: { kind: CONTACT_ANSWERED },
      steps: [toChannel('New message from {{item.name}}\n\n{{answer.all}}')],
    }),
    { words: [...FORM, ...SLACK], needs: ['form', 'connection'], questions: [channel('steps.0')] },
  ),
  template(
    'enquiry-person',
    'enquiries',
    'Right Person for Each Enquiry',
    'One kind of enquiry goes to one person, the rest to another.',
    () => ({
      trigger: { kind: CONTACT_ANSWERED },
      steps: [
        {
          kind: 'if',
          conditions: [{ kind: ANSWER, field: 'all', op: 'contains', text: 'wedding' }],
          then: [answerEmail({ person: '' })],
          else: [ownerEmail()],
        },
      ],
    }),
    {
      words: [...FORM, 'route', 'forward', 'assign', 'split', 'wedding'],
      needs: ['form'],
      questions: [
        ask('word', 'word', 'When an answer mentions', 'steps.0.conditions.0', ['text']),
        ask('them', 'mail_to', 'Email it to', 'steps.0.then.0', ['to']),
        ask('rest', 'mail_to', 'Everything else goes to', 'steps.0.else.0', ['to']),
      ],
    },
  ),
  template(
    'enquiry-follow',
    'enquiries',
    'Follow Up if Nobody Has Replied',
    'If an enquiry is still unanswered after two days, you hear about it.',
    () => ({
      trigger: { kind: CONTACT_ANSWERED },
      conditions: [{ kind: NOT_REPLIED }],
      steps: [
        { kind: 'wait', hours: 48 },
        {
          ...ownerEmail(),
          subject: 'Nobody has replied to this yet',
          body: 'This came from your site and is still waiting for an answer.\n\n{{answer.all}}',
        },
      ],
    }),
    {
      words: [...FORM, 'remind', 'chase', 'unanswered', 'nobody', 'late'],
      needs: ['form'],
      questions: [
        ask('wait', 'wait', 'After how long?', 'steps.0', ['hours']),
        ask('who', 'mail_to', 'Who should be reminded?', 'steps.1', ['to']),
      ],
    },
  ),

  // ---- Dates ----
  // These open in the timed changes' window, with the page in it (apps/live components/timed); in the builder, the
  // same rule.
  template(
    'holidays',
    'dates',
    HOLIDAY_NAME,
    'A notice goes up on one date and comes down on another, every year if you like.',
    () => {
      const from = { on: nextDayOfYear('12-24'), at: '17:00' };
      const until = { on: addDays(from.on, 9), at: '09:00' };
      return {
        trigger: between(from, until, true),
        steps: [
          { kind: SHOW_NOTICE, words: closedWords(from, until) } satisfies ShowNotice,
          part({ text: 'Closed for the holidays' }),
        ],
      };
    },
    {
      words: [...SHUT, 'closed', 'notice', 'banner'],
      questions: [
        dates,
        ask('words', 'words', 'What should it say?', 'steps.0', ['words']),
        ask('part', 'part', 'Also change', 'steps.1', ['section', 'node', 'text'], true),
      ],
      // The notice names its dates, until someone writes their own.
      follow: (body, answered) => {
        if (!answered.has('dates') || answered.has('words')) return body;
        const { on, at, until } = body.trigger as unknown as AutomationOnDate;
        const [notice, ...rest] = body.steps;
        const words = until ? closedWords({ on, at }, until) : notice!['words'];
        return { ...body, steps: [{ ...notice!, words }, ...rest] };
      },
    },
  ),
  template(
    'sale',
    'dates',
    'Sale or Offer',
    'New words, prices or a banner for set dates, then back to normal.',
    () => ({
      trigger: between(
        { on: addDays(today(), 1), at: '09:00' },
        { on: addDays(today(), 8), at: '23:45' },
        false,
      ),
      steps: [
        { kind: SHOW_NOTICE, words: '20% off everything this week.' } satisfies ShowNotice,
        { kind: SHOW_SECTION, section: '', show: true, live: true },
      ],
    }),
    {
      words: ['discount', 'price', 'promotion', 'black', 'deal', 'banner', 'coupon', 'season'],
      questions: [
        dates,
        ask('words', 'words', 'What should it say?', 'steps.0', ['words']),
        ask('section', 'section', 'Also show', 'steps.1', ['section', 'show'], true),
      ],
    },
  ),
  template(
    'event-finished',
    'dates',
    'Event Finished',
    'Once the day has passed, Book Now becomes See You Next Year.',
    () => ({
      trigger: { kind: 'on_date', on: addDays(today(), 1), at: '23:00' },
      steps: [
        part({ text: 'See You Next Year', link: null }),
        toOwner(
          '{{item.name}} now says your event is over',
          'The day has passed, so the button on your site has changed: {{site.address}}\n\nChange it back or write something new: {{item.url}}',
        ),
      ],
    }),
    {
      words: ['booking', 'tickets', 'over', 'past', 'date', 'wedding', 'festival', 'sold'],
      questions: [
        ask('date', 'date', 'When is it over?', 'trigger', ['on', 'at']),
        ask('part', 'part', 'Which button, and its new words?', 'steps.0', [
          'section',
          'node',
          'text',
        ]),
      ],
    },
  ),
  template(
    'summer-hours',
    'dates',
    'Summer Opening Hours',
    'Your summer hours appear in June and your usual ones return in September.',
    () => {
      const from = nextDayOfYear('06-01');
      return {
        trigger: between(
          { on: from, at: '06:00' },
          { on: `${from.slice(0, 4)}-09-01`, at: '06:00' },
          true,
        ),
        steps: [part({ text: 'Every day, 9am to 8pm' })],
      };
    },
    {
      words: ['season', 'winter', 'times', 'open', 'hours'],
      questions: [
        dates,
        ask('part', 'part', 'Which hours, and the new ones?', 'steps.0', [
          'section',
          'node',
          'text',
        ]),
      ],
    },
  ),

  // ---- Fresh Content ----
  template(
    'republish-content',
    'fresh',
    'Republish When an Article Changes',
    'Edit an article in your knowledgebase and the page keeps up.',
    () => ({ trigger: { kind: CONNECTED_CHANGED }, steps: [publish()] }),
    { words: ['connected', 'blog', 'update', 'sync', 'document'], needs: ['connected'] },
  ),
  template(
    'update-from-plan',
    'fresh',
    'Update From a Plan',
    'Move a card to Sold Out and the site says so until the next day, once you say yes.',
    () => ({
      trigger: { kind: CONNECTED_CHANGED, moves: { to: 'Sold Out' } },
      steps: [
        part({ text: 'Sold Out', ask: true }),
        { kind: 'wait', hours: 24 },
        { kind: PUT_BACK },
      ],
    }),
    {
      words: ['stock', 'menu', 'board', 'column', 'liveplanner', 'available'],
      needs: ['connected'],
      questions: [
        ask('plan', 'source', 'Which plan and column?', 'trigger', ['source', 'moves']),
        ask('part', 'part', 'Which words, and what they become?', 'steps.0', [
          'section',
          'node',
          'text',
        ]),
      ],
    },
  ),
  template(
    'share-news',
    'fresh',
    'Share What’s New',
    'When the site changes, a short summary goes to your Space.',
    () => ({
      trigger: { kind: SITE_PUBLISHED },
      steps: [
        summarise(),
        {
          kind: 'space_post',
          target: inApp('livehuddle'),
          spaceTab: '',
          text: '{{item.name}} has changed: {{site.changes}}\n\n{{summary}}\n\n{{site.address}}',
        },
      ],
    }),
    {
      words: ['announce', 'team', 'livehuddle', 'news', 'summary'],
      needs: ['space'],
      questions: [ask('space', 'space', 'Which Space?', 'steps.1', ['target', 'spaceTab'])],
    },
  ),
  template(
    'month-record',
    'fresh',
    'Keep a Record of Each Month',
    'A page on how the site stands, written for you every month.',
    () => ({
      trigger: { kind: 'scheduled', every: 'month', dayOfMonth: 1, at: '09:00' },
      steps: [
        summarise(),
        {
          kind: 'kb_page',
          target: inApp('liveknowledge'),
          title: '{{item.name}}, {{now.date}}',
          body: '{{summary}}\n\nWaiting to be published: {{site.changes}}\n\n{{site.address}}',
        },
      ],
    }),
    {
      words: ['monthly', 'log', 'history', 'report', 'liveknowledge', 'wiki'],
      needs: ['knowledgebase'],
      questions: [
        ask('knowledgebase', 'knowledgebase', 'Which knowledgebase?', 'steps.1', ['target']),
      ],
    },
  ),
  template(
    'still-current',
    'fresh',
    'Is This Still Current?',
    'A reminder when nobody has touched the site for three months.',
    () => ({
      trigger: { kind: 'not_edited', days: 90, at: '09:00' },
      steps: [
        toOwner(
          'Is {{item.name}} still current?',
          'Nobody has changed {{item.name}} for a while. Have a look: {{item.url}}',
        ),
      ],
    }),
    {
      words: ['old', 'stale', 'review', 'remind', 'outdated'],
      questions: [ask('days', 'days', 'After how many days?', 'trigger', ['days'])],
    },
  ),

  // ---- Watching ----
  template(
    'problem-found',
    'watching',
    'Problem Found',
    'A check every morning, and an email only if something is broken.',
    () => ({
      trigger: daily('08:00'),
      conditions: [{ kind: SITE_PROBLEMS }],
      steps: [
        toOwner(
          '{{item.name}} has something to fix',
          'This would stop the site being published: {{site.problems}}\n\nPut it right: {{item.url}}',
        ),
      ],
    }),
    { words: ['broken', 'error', 'check', 'monitor', 'wrong', 'daily'], questions: [clock] },
  ),
  template(
    'publish-failed',
    'watching',
    'Tell Slack When a Publish Fails',
    'Your channel hears at once if the site couldn’t go live, and why.',
    () => ({
      trigger: { kind: PUBLISH_FAILED },
      steps: [
        toChannel(
          'A publish of {{item.name}} was stopped: {{site.problems}} The live site is as it was. {{item.url}}',
        ),
      ],
    }),
    {
      words: [...SLACK, 'error', 'stopped', 'broken'],
      needs: ['connection'],
      questions: [channel('steps.0')],
    },
  ),
  template(
    'weekly-summary',
    'watching',
    'Weekly Site Summary',
    'A short Friday email on the site and what is waiting to go live.',
    () => ({
      trigger: weekly('16:00'),
      steps: [
        summarise(),
        toOwner(
          'This week in {{item.name}}',
          '{{summary}}\n\nWaiting to be published: {{site.changes}}\n\n{{item.url}}',
        ),
      ],
    }),
    { words: ['report', 'digest', 'week'], questions: [day] },
  ),
  template(
    'snapshot-friday',
    'watching',
    'Snapshot Every Friday',
    'A copy of the site is kept each week, so you can always go back.',
    () => ({
      trigger: weekly('17:00'),
      steps: [{ kind: 'take_snapshot', name: 'Week of {{now.date}}' }],
    }),
    { words: ['backup', 'copy', 'save', 'restore', 'weekly'], questions: [day] },
  ),
  template(
    'snapshot-quiet',
    'watching',
    'Snapshot After a Busy Day',
    'When editing goes quiet for an hour, a copy is kept.',
    () => ({
      trigger: { kind: 'edited', minutes: 60 },
      steps: [{ kind: 'take_snapshot', name: 'After edits on {{now.date}}' }],
    }),
    {
      words: ['backup', 'copy', 'save', 'restore', 'edits'],
      questions: [ask('minutes', 'minutes', 'After how long?', 'trigger', ['minutes'])],
    },
  ),
  template(
    'reset-practice',
    'watching',
    'Reset a Practice Site',
    'Let people try things, then put the site back every night.',
    () => ({
      trigger: daily('00:00'),
      steps: [{ kind: 'revert_snapshot', snapshot: '' }],
    }),
    {
      words: ['training', 'demo', 'sandbox', 'class', 'workshop', 'nightly', 'undo'],
      questions: [
        ask('snapshot', 'snapshot', 'Back to which snapshot?', 'steps.0', ['snapshot']),
        clock,
      ],
    },
  ),

  // ---- Teamwork ----
  template(
    'feedback-slack',
    'teamwork',
    'Feedback to Slack',
    'New comments on the site are posted where your team talks.',
    () => ({
      trigger: { kind: 'comment_added' },
      steps: [toChannel('{{person}} on {{item.name}}: {{comment}}\n{{tab.url}}')],
    }),
    {
      words: [...SLACK, 'comment', 'review', 'notes'],
      needs: ['connection'],
      questions: [channel('steps.0')],
    },
  ),
  template(
    'feedback-done',
    'teamwork',
    'Feedback Addressed',
    'You hear when the last comment is dealt with.',
    (item) => ({
      trigger: { kind: 'threads_resolved' },
      steps: [tell(me(item), 'Every comment on {{item.name}} is dealt with. {{item.url}}')],
    }),
    { words: ['comment', 'review', 'finished', 'done'], questions: [people('steps.0')] },
  ),
  template(
    'thread-sorted',
    'teamwork',
    'Tell Them It’s Sorted',
    'When a comment is resolved, the team is told, with a link.',
    (item) => ({
      trigger: { kind: 'thread_resolved' },
      steps: [
        tell(everyone(item), '{{person}} resolved a comment on {{item.name}}. See it: {{tab.url}}'),
      ],
    }),
    { words: ['comment', 'fixed', 'resolved', 'done'], questions: [people('steps.0')] },
  ),
  template(
    'jobs-plan',
    'teamwork',
    'Put Jobs on the Plan',
    'A job given to someone in a comment becomes a card.',
    () => ({
      trigger: { kind: 'action_assigned' },
      steps: [
        {
          kind: 'plan_card',
          target: inApp('liveplanner'),
          board: '',
          column: '',
          title: '{{action}}',
          description: '{{person}} gave this to {{assignee}} on {{item.name}}.',
          assignee: '{{assignee}}',
          linkBack: true,
          skipIfOpen: true,
        },
      ],
    }),
    {
      words: ['task', 'todo', 'action', 'board', 'liveplanner', 'assign'],
      needs: ['plan'],
      questions: [plan('steps.0')],
    },
  ),
  template(
    'job-done',
    'teamwork',
    'Tell Me When a Job Is Done',
    'You hear as soon as a job from a comment is ticked off.',
    (item) => ({
      trigger: { kind: 'action_done' },
      steps: [tell(me(item), '{{person}} finished “{{action}}” on {{item.name}}. {{tab.url}}')],
    }),
    { words: ['task', 'todo', 'action', 'finished', 'complete'], questions: [people('steps.0')] },
  ),
  template(
    'welcome-editors',
    'teamwork',
    'Welcome New Editors',
    'Anyone who joins to edit gets an email on how you like things done.',
    () => ({
      trigger: { kind: 'joined' },
      conditions: [{ kind: 'who', who: [{ role: 'editor' }] }],
      steps: [
        {
          kind: 'email',
          to: { trigger: true },
          subject: 'Welcome to {{item.name}}',
          body: 'Hello {{person}},\n\nYou can edit {{item.name}} now. Change what you like: nothing is live until someone presses Publish. Leave a comment on anything you’re not sure of.\n\n{{item.url}}',
        },
      ],
    }),
    {
      words: ['new', 'join', 'invite', 'onboarding', 'guide', 'hello'],
      questions: [ask('words', 'message', 'What should it say?', 'steps.0', ['body'])],
    },
  ),
  template(
    'access-slack',
    'teamwork',
    'Access Requests to Slack',
    'When someone asks to edit, your channel sees it.',
    () => ({
      trigger: { kind: 'access_requested' },
      steps: [toChannel('{{person}} asked for access to {{item.name}}: {{item.url}}')],
    }),
    {
      words: [...SLACK, 'permission', 'share', 'invite'],
      needs: ['connection'],
      questions: [channel('steps.0')],
    },
  ),
  template(
    'agent-edits',
    'teamwork',
    'Tell Me When an Agent Edits',
    'Know when an AI agent has changed the site.',
    () => ({
      trigger: { kind: AGENT_CHANGED_EVENT },
      steps: [
        toOwner(
          '{{person}} changed {{item.name}}',
          '{{person}} made changes to {{item.name}}. Have a look: {{item.url}}',
        ),
      ],
    }),
    { words: ['ai', 'bot', 'assistant', 'mcp', 'claude', 'chatgpt'] },
  ),
  template(
    'version-notes',
    'teamwork',
    'Keep Notes on Each Version',
    'Every snapshot adds a dated page to a document, ready for your notes.',
    () => ({
      trigger: { kind: 'snapshot_taken' },
      steps: [
        {
          kind: 'doc_tab',
          target: inApp('livedocuments'),
          docTemplate: '',
          name: '{{item.name}}, {{now.date}}',
        },
      ],
    }),
    {
      words: ['changelog', 'log', 'record', 'history', 'livedocuments'],
      needs: ['document'],
      questions: [
        ask('document', 'document', 'Which document?', 'steps.0', ['target', 'docTemplate']),
      ],
    },
  ),
];
