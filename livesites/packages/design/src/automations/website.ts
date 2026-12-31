// The website's own kinds (docs/specs/013-workspace/automations.md "Triggers of its own", "Steps of its own",
// "Conditions of its own", "Values of its own"): what a site's rules can start from, do, ask and say that no other
// app's can. What each needs of the room (the publish, the checks, what is waiting) is worked out there and handed in
// as a value (site-room/automations/site-publish-kit.ts). Pure.

import { DAY_MS } from '@liveworkspace/automations';
import type { AutomationClock } from '@liveworkspace/automations';
import {
  defineAction,
  defineCondition,
  defineEventTrigger,
  defineTrigger,
  type ActionKind,
  type ConditionKind,
  type ItemEvent,
  type ItemOwnRef,
  type ItemPart,
  type TriggerKind,
  type ValueKind,
} from '@liveworkspace/automations/item';
import { clock, id, not, refuse, whole } from '@liveworkspace/automations';

export const WEBSITE_GROUP = 'Website';

// ---- Triggers --------------------------------------------------------------------------------------------------------

export const SITE_PUBLISHED = 'site_published';
export const PUBLISH_FAILED = 'publish_failed';
export const CONNECTED_CHANGED = 'connected_changed';
export const CHANGES_WAITING = 'changes_waiting';
// The event a change notice queues: the quiet stretch starts, or starts again, at each.
export const SOURCE_EDITED = 'source_edited';

/** How long after the last edit Connected Content Changed starts. */
export const CONNECTED_QUIET_MS = 5 * 60_000;
export const WAITING_DAYS_MAX = 90;

const publishedTrigger = defineEventTrigger({
  kind: SITE_PUBLISHED,
  name: 'Site Published',
  group: WEBSITE_GROUP,
  line: 'the site goes live with new changes, by a person or a rule',
  fromRules: true,
  said: (who) => `${who} published the site`,
});

const failedTrigger = defineEventTrigger({
  kind: PUBLISH_FAILED,
  name: 'Publish Failed',
  group: WEBSITE_GROUP,
  line: 'a publish is stopped, and the live site stays as it was',
  fromRules: true,
  said: (who) => `${who}’s publish was stopped`,
});

// `source`: the one item or folder it is about, absent for anything the site shows; `name` its name as picked.
export type ConnectedChanged = { kind: 'connected_changed'; source?: string; name?: string };

const words = (value: unknown): string => (typeof value === 'string' ? value : '');
const NAME_MAX = 200;
const named = (value: unknown): { name?: string } => {
  const name = words(value).trim().slice(0, NAME_MAX);
  return name ? { name } : {};
};

const dataText = (event: ItemEvent, key: string): string => {
  const value = event.data?.[key];
  return value === undefined ? '' : String(value);
};

const connectedTrigger = defineTrigger<ConnectedChanged & ItemPart>({
  kind: CONNECTED_CHANGED,
  name: 'Connected Content Changed',
  group: WEBSITE_GROUP,
  line: 'something the site shows from another app was edited, then left for five minutes',
  format:
    '{"kind":"connected_changed","source"?:the id of an item the site shows,"name"?:its name} (five minutes after ' +
    'the last edit; with no source, anything the site shows)',
  hears: [],
  personless: true,
  read: (value, path) => ({
    kind: CONNECTED_CHANGED,
    ...(value['source'] === undefined ? {} : { source: id(value['source'], `${path}.source`) }),
    ...(value['source'] === undefined ? {} : named(value['name'])),
  }),
  defaults: () => ({ kind: CONNECTED_CHANGED }),
  matches: (trigger, event) =>
    trigger.source === undefined || trigger.source === event.data?.['source.id'],
  words: (trigger) => [
    {
      chip: trigger.source
        ? `“${trigger.name ?? 'Connected Content'}” Changed`
        : 'Connected Content Changed',
      trigger: true,
    },
  ],
  said: (_trigger, event) => {
    const edits = Number(event.data?.['source.edits'] ?? 1);
    const name = dataText(event, 'source.name');
    return `${name ? `“${name}”` : 'Connected content'} changed${edits > 1 ? `, ${edits} edits` : ''}`;
  },
  settle: { after: [SOURCE_EDITED], quietMs: () => CONNECTED_QUIET_MS, key: () => '' },
});

export type ChangesWaiting = { kind: 'changes_waiting'; days: number; at: AutomationClock };
const days = (n: number) => `${n} ${n === 1 ? 'Day' : 'Days'}`;

const waitingTrigger = defineTrigger<ChangesWaiting & ItemPart>({
  kind: CHANGES_WAITING,
  name: 'Changes Waiting',
  group: WEBSITE_GROUP,
  line: 'changes have waited unpublished for a number of days',
  format:
    `{"kind":"changes_waiting","days":1 to ${WAITING_DAYS_MAX},"at":"HH:MM" on the quarter hour} (unpublished for ` +
    'that many days, checked daily; once each time changes are left that long)',
  hears: [],
  time: true,
  counts: true,
  personless: true,
  read: (value, path) => ({
    kind: CHANGES_WAITING,
    days: whole(value['days'], `${path}.days`, 1, WAITING_DAYS_MAX),
    at: clock(value['at'], `${path}.at`),
  }),
  defaults: () => ({ kind: CHANGES_WAITING, days: 7, at: '09:00' }),
  matches: () => false,
  words: (trigger) => [{ chip: `Changes Waiting for ${days(trigger.days)}`, trigger: true }],
  said: (trigger) => `Automation · Changes waiting for ${days(trigger.days).toLowerCase()}`,
  // Once a stretch: it is named by the first change left waiting.
  due: (trigger, at) =>
    at.since != null && at.moment - at.since >= trigger.days * DAY_MS ? String(at.since) : null,
});

export const WEBSITE_TRIGGERS: readonly TriggerKind[] = [
  publishedTrigger,
  failedTrigger,
  connectedTrigger,
  waitingTrigger,
];

// ---- Steps -----------------------------------------------------------------------------------------------------------

export const PUBLISH_SITE = 'publish_site';
export const SHOW_SECTION = 'show_section';
export type SectionDevice = 'tablet' | 'phone';
// `except`: the devices the section's own Visibility switches leave off while it is shown.
export type ShowSection = {
  kind: 'show_section';
  section: string;
  show: boolean;
  name?: string;
  except?: SectionDevice[];
};

// Where the dry run says it would go: the room's own value, empty before a first publish.
const ADDRESS = '{{site.address}}';
const WOULD_SEND = '{{site.changes}}';

const publishSite = defineAction<{ kind: 'publish_site' } & ItemPart>({
  kind: PUBLISH_SITE,
  name: 'Publish Site',
  group: WEBSITE_GROUP,
  line: 'sends every waiting change live, with the checks and limits of the Publish button',
  format:
    '{"kind":"publish_site"} (every waiting change goes live together, as the rule’s author; never a first publish)',
  // The site's content is read, never written: an edit made while it publishes is still its person's.
  writes: false,
  read: () => ({ kind: PUBLISH_SITE }),
  defaults: () => ({ kind: PUBLISH_SITE }),
  words: () => [{ chip: 'Publish Site' }],
  would: (_a, ctx) => {
    const address = ctx.fill(ADDRESS);
    if (!address) return 'Would wait: this site has to be published once by hand first';
    const changes = ctx.fill(WOULD_SEND);
    return changes
      ? `Would publish ${changes} to ${address}`
      : `Would do nothing: nothing new to publish to ${address}`;
  },
});

const DEVICE_WORDS: Readonly<Record<SectionDevice, string>> = { tablet: 'Tablet', phone: 'Phone' };
/** "Tablet and Phone", for the devices a shown section stays off on. */
export const deviceWords = (devices: readonly SectionDevice[]): string =>
  devices.map((d) => DEVICE_WORDS[d]).join(' and ');

/** A section by the name it was picked with, quoted; "a section" while nothing is picked. */
export const sectionStepWords = (step: Pick<ShowSection, 'section' | 'name'>): string =>
  step.section ? `“${step.name ?? 'Untitled Section'}”` : 'a Section';

function devicesOf(value: unknown, path: string): { except?: SectionDevice[] } {
  if (value === undefined) return {};
  if (!Array.isArray(value) || !value.every((d) => d === 'tablet' || d === 'phone'))
    refuse(path, `${path} must list tablet, phone or both`);
  const list = (['tablet', 'phone'] as const).filter((d) => (value as unknown[]).includes(d));
  return list.length ? { except: list } : {};
}

const showSection = defineAction<ShowSection & ItemPart>({
  kind: SHOW_SECTION,
  name: 'Show or Hide a Section',
  group: WEBSITE_GROUP,
  line: 'shows a section, or hides it, on every device; it goes live with the next publish',
  format:
    '{"kind":"show_section","section":a section’s id,"show":true to show it or false to hide it,"name"?:its name,' +
    '"except"?:["tablet","phone"] (devices it stays hidden on)} (follow it with publish_site for visitors to see it; ' +
    'at the end of an on_date trigger with until it does the opposite)',
  read: (value, path) => ({
    kind: SHOW_SECTION,
    section: id(value['section'], `${path}.section`),
    show:
      typeof value['show'] === 'boolean'
        ? value['show']
        : refuse(`${path}.show`, `${path}.show must be true or false`),
    ...named(value['name']),
    ...devicesOf(value['except'], `${path}.except`),
  }),
  defaults: () => ({ kind: SHOW_SECTION, section: '', show: true }),
  words: (a) => [{ chip: `${a.show ? 'Show' : 'Hide'} ${sectionStepWords(a)}` }],
  would: (a) => `Would ${a.show ? 'show' : 'hide'} ${sectionStepWords(a)}`,
  summary: (a) => (a.show ? 'Show a Section' : 'Hide a Section'),
});

export const WEBSITE_ACTIONS: readonly ActionKind[] = [publishSite, showSection];

// ---- Conditions ------------------------------------------------------------------------------------------------------

export const SITE_UNPUBLISHED = 'site_unpublished';
export const SITE_PROBLEMS = 'site_problems';
type AskSite = { kind: string; not?: true };

// The room's answers, read as values a text can't hold: how many changes wait and how many things would stop a
// publish, as numbers in words.
export const WAITING_COUNT = '#waiting';
export const PROBLEM_COUNT = '#problems';

const siteCondition = (o: {
  kind: string;
  name: string;
  line: string;
  count: string;
  has: string;
  hasNot: string;
  found: (n: number) => string;
  none: string;
}): ConditionKind =>
  defineCondition<AskSite & ItemPart>({
    kind: o.kind,
    name: o.name,
    group: 'Conditions',
    line: o.line,
    format: `{"kind":"${o.kind}","not"?:true} (${o.line})`,
    read: (value, path) => ({ kind: o.kind, ...not(value['not'], `${path}.not`) }),
    defaults: () => ({ kind: o.kind }),
    words: (c) => [{ word: 'the site' }, { chip: c.not ? o.hasNot : o.has }],
    holds: (c, ctx) => {
      const n = Number(ctx.value(o.count)) || 0;
      return { ok: n > 0 !== (c.not === true), text: n > 0 ? o.found(n) : o.none };
    },
  });

export const WEBSITE_CONDITIONS: readonly ConditionKind[] = [
  siteCondition({
    kind: SITE_UNPUBLISHED,
    name: 'Has Unpublished Changes',
    line: 'the site, or something it shows, differs from what is live',
    count: WAITING_COUNT,
    has: 'Has Unpublished Changes',
    hasNot: 'Has No Unpublished Changes',
    found: (n) => `${n} ${n === 1 ? 'change waits' : 'changes wait'} to be published`,
    none: 'Nothing waits to be published',
  }),
  siteCondition({
    kind: SITE_PROBLEMS,
    name: 'Has Problems',
    line: 'a check would stop a publish now',
    count: PROBLEM_COUNT,
    has: 'Has Problems',
    hasNot: 'Has No Problems',
    found: (n) => `${n} ${n === 1 ? 'thing' : 'things'} would stop a publish`,
    none: 'No check would stop a publish',
  }),
];

// ---- Values ----------------------------------------------------------------------------------------------------------

export const SITE_ADDRESS = 'site.address';
export const SITE_CHANGES = 'site.changes';
export const PROBLEMS_FOUND = 'site.problems';

// Each from its event where that says it (a publish's own), else the room's answer for now, which comes first.
const value = (name: string, label: string): ValueKind => ({
  name,
  label,
  fill: (ctx) => dataText(ctx.event, name),
});
export const WEBSITE_VALUES: readonly ValueKind[] = [
  value(SITE_ADDRESS, 'Site Address'),
  value(SITE_CHANGES, 'What Changed'),
  value(PROBLEMS_FOUND, 'Problems Found'),
];

// ---- References ------------------------------------------------------------------------------------------------------

/** What these kinds name that only a site has: a section, and something it shows. */
export const WEBSITE_REFS: readonly ItemOwnRef[] = [
  {
    field: 'section',
    noun: 'a section',
    title: 'The section',
    gone: 'The section it shows or hides is gone',
  },
  {
    field: 'source',
    noun: 'something the site shows',
    title: 'The content',
    gone: 'The site doesn’t show that content any more',
  },
];
