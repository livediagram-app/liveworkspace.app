import { join, resolve } from 'node:path';
import {
  CTA_SOURCES,
  isValidTelemetryEvent,
  TELEMETRY_CATEGORIES,
  type TelemetryEvent,
} from '@livepeople/api-schema';
import { ALL_TIMING_TYPES, isTimingType } from '@liveworkspace/api-schema/timing-telemetry';
import { catalogueEvents } from '@liveworkspace/settings/catalogue';
import { CATALOGUE as SETTINGS } from '@liveworkspace/settings/catalogues/livepeople';
import { SIGNUP_CHANNELS } from '@liveworkspace/attribution';
import { describe, expect, it } from 'vitest';
import { allGroups } from '../_shared/app';
import { INTRO_VIDEO } from '../_shared/intro-video';
import { ITEM_CALLS } from '../_shared/item-call-metrics';
import { SIGN_UP_SPLITS } from '../_shared/signup-splits';
import { groupMetrics, isStack, matches, type Metric } from '../_shared/metric-series';
import { COMPUTED, scanEmitters, type Emit } from '../emitter-scan';
import {
  helpEditionEmitters,
  platformComputedEmitters,
  platformEmitters,
  sharedAgentEmitters,
  sharedClientEmitters,
  sharedSiteEmitters,
} from '../platform-emitters';
import { LIVEPEOPLE } from './config';
import { EMAIL_WORDS, EMAILS_SENT, SETTINGS_CHANGED } from './metric-catalogue';

const ROOT = resolve(__dirname, '../../../../../../livepeople');
const TREE = { root: ROOT, roots: ['apps', 'packages'], skip: join(ROOT, 'none') };

const name = (e: { category: unknown; action: unknown }) =>
  `${String(e.category)}·${String(e.action)}`;

// What each emit whose type is worked out at run time can say, by a value or two of each shape it takes.
const COMPUTED_TYPES: Readonly<Record<string, readonly string[]>> = {
  'Ai·Ran': ['Prepare', 'Notes', 'Review', 'Field', 'Journey'],
  'Cta·Opened': Object.entries(CTA_SOURCES).flatMap(([page, slots]) =>
    slots.map((s) => `${page}.${s}`),
  ),
  'Cta·Created': Object.entries(CTA_SOURCES).flatMap(([page, slots]) =>
    slots.map((s) => `${page}.${s}`),
  ),
  'Cli·Used': ['PersonLs', 'RecordAdd'],
  'Email·Sent': Object.keys(EMAIL_WORDS),
  'Error·Api': [
    'Http403.SavePerson',
    'Network.LoadPerson',
    'Internal.Get.Persons',
    'Internal.Get.Media.App.Images.Bytes',
    'Unavailable.Get.Media.App.Images.Bytes',
  ],
  'Error·Client': ['Uncaught.Person.TypeError', 'Render.Timeline.Error'],
  'Error·Warning': ['AccountWait.Timeout.One'],
  'Help·Changed': ['Scope.livepeople'],
  'Help·Helpful': ['log-a-catchup'],
  'Help·Unhelpful': ['log-a-catchup'],
  'Help·View': ['log-a-catchup'],
  'Mcp·Used': ['FindPersons', 'AddRecord'],
  'Page·View': ['/', '/person', '/help', '/telemetry', '/community', '/features/timeline'],
  'Record·Created': ['Catchup', 'Performance', 'Meeting', 'Comment'],
  'Search·Selected': ['Record', 'Command', 'Item'],
  'Session·Attributed': SIGNUP_CHANNELS,
  'Timing·Measured': ALL_TIMING_TYPES.filter(
    (type) => !/^(WarmPaint|TabLoad|Save|Room)/.test(type),
  ),
  'UI·Opened': ['log-a-catchup', 'AutomationTemplate.summary-email'],
  'UI·Toggled': ['AppearanceLight', 'AppearanceDark', 'AppearanceAuto'],
};
// Emitted in one place for every event a shared part names, and scanned where the shared part names them.
const FORWARDED = new Set([
  'apps/editor/components/automations/plumbing.ts',
  'apps/editor/lib/explorer-host.ts',
  'apps/editor/lib/telemetry.ts',
]);
// The shared Explorer's rule events, by the words the editor gives them.
const AUTOMATION_EVENTS: readonly [string, string, string][] = [
  ['UI', 'Opened', 'Automations'],
  ['Document', 'Created', 'AutomationRule'],
  ['Document', 'Changed', 'AutomationSecret'],
  ['Document', 'Copied', 'AutomationSecret'],
  ['Document', 'Toggled', 'AutomationOn'],
  ['Document', 'Deleted', 'AutomationRule'],
  ['Document', 'Tested', 'AutomationRule'],
  ['Document', 'Ran', 'AutomationManual'],
];

const EMITS: Emit[] = [
  ...scanEmitters(ROOT, TREE.roots, TREE.skip),
  ...platformEmitters(isValidTelemetryEvent, 'Document'),
  ...sharedClientEmitters(TREE),
  ...sharedSiteEmitters(),
  ...sharedAgentEmitters(),
  ...helpEditionEmitters('livepeople'),
];
const PLATFORM = platformComputedEmitters(isValidTelemetryEvent);
const typesOf = (e: Emit): readonly (string | null)[] | undefined =>
  e.type === COMPUTED
    ? (PLATFORM[`${e.path} ${name(e)}`]?.values ?? COMPUTED_TYPES[name(e)])
    : [e.type];
const known = EMITS.filter((e) => !FORWARDED.has(e.path));

// Shared parts livepeople never shows: a person has no live image and no embed.
const NEVER = /LiveImage|EmbedCode/;

type Sent = { category: string; action: string; type: string | null };
const SENT: Sent[] = [
  ...known.flatMap((e) =>
    (typesOf(e) ?? []).map((type) => ({
      category: String(e.category),
      action: String(e.action),
      type,
    })),
  ),
  ...AUTOMATION_EVENTS.map(([category, action, type]) => ({ category, action, type })),
  ...catalogueEvents(SETTINGS).map((e) => ({ ...e, type: e.type ?? null })),
].filter((e) => isValidTelemetryEvent(e) && !NEVER.test(e.type ?? ''));

const CHARTS = [...new Set(allGroups(LIVEPEOPLE).flatMap(groupMetrics))];
const counting = (e: Sent) => CHARTS.filter((m) => matches(m, e.category, e.action, e.type));
const label = (e: Sent) => `${e.category}·${e.action}·${e.type ?? ''}`;

describe('livepeople’s telemetry dashboard', () => {
  it('knows what every emit in the repo can say', () => {
    expect(known.length).toBeGreaterThan(100);
    expect(known.filter((e) => !typesOf(e)).map((e) => `${name(e)} ${e.path}`)).toEqual([]);
  });

  it('charts every event that can be sent', () => {
    expect([...new Set(SENT.filter((e) => !counting(e).length).map(label))]).toEqual([]);
  });

  it('has no chart that nothing can fill', () => {
    // Filled by the services: a call's own events, the intro video's and the split of new visitors.
    const elsewhere = new Set<Metric>(
      [...ITEM_CALLS.members, INTRO_VIDEO, ...SIGN_UP_SPLITS].flatMap((m) =>
        isStack(m) ? m.members : [m],
      ),
    );
    const idle = CHARTS.filter(
      (m) => !elsewhere.has(m) && !SENT.some((e) => matches(m, e.category, e.action, e.type)),
    );
    expect(idle.map((m) => m.title)).toEqual([]);
  });

  it('counts no event in two charts', () => {
    const twice = SENT.flatMap((e) => {
      const charts = counting(e).filter((m) => !SETTINGS_CHANGED.members.includes(m));
      return charts.length > 1 ? [`${label(e)}: ${charts.map((m) => m.title).join(' + ')}`] : [];
    });
    expect([...new Set(twice)]).toEqual([]);
  });

  it('explains every event in plain words', () => {
    const vague = SENT.map((e) => LIVEPEOPLE.explain(e.category, e.action, e.type)).filter((said) =>
      said.startsWith('Someone did '),
    );
    expect([...new Set(vague)]).toEqual([]);
  });

  it('gives every category a colour, and times only what it says it times', () => {
    expect(Object.keys(LIVEPEOPLE.categoryColors).sort()).toEqual([...TELEMETRY_CATEGORIES].sort());
    expect(COMPUTED_TYPES['Timing·Measured']!.every(isTimingType)).toBe(true);
    expect(isStack(EMAILS_SENT)).toBe(true);
  });

  it('can’t be sent how someone is doing or was rated', () => {
    const private_: TelemetryEvent[] = [
      { category: 'Record', action: 'Created', type: 'Good' },
      { category: 'Review', action: 'Changed', type: 'Strong' },
      { category: 'Person', action: 'Created', type: 'Priya' },
    ];
    expect(private_.filter(isValidTelemetryEvent)).toEqual([]);
  });
});
