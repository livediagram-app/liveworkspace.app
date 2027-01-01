// The website's kinds and the shortcuts' rules (docs/specs/013-workspace/automations.md): each read, refused, worded
// and held; and each shortcut's rule read by the api, found again by what it does, and lost once it does something else.
import { describe, expect, it } from 'vitest';
import {
  itemRuleSummary,
  readItemRule,
  type ItemEvent,
  type ItemHoldContext,
  type ItemPart,
  type ItemRuleBody,
} from '@liveworkspace/automations/item';
import {
  KINDS,
  nextWeekday,
  publishLaterRule,
  publishTimeRule,
  publishWeeklyRule,
  republishRule,
  republishRuleOf,
  sectionDatesRule,
  sectionDatesRuleOf,
} from './index';

const NAMES = { itemWord: 'site' as const };
const base: ItemRuleBody = {
  name: 'R',
  trigger: { kind: 'manual' },
  conditions: [],
  steps: [{ kind: 'publish_site' }],
  chain: false,
  timeZone: 'UTC',
};
const read = (over: Partial<ItemRuleBody>) => readItemRule({ ...base, ...over }, KINDS);
const event = (data: ItemEvent['data'] = {}): ItemEvent => ({ id: 'e', kind: 'x', at: 0, data });
const chip = (part: ItemPart, of: 'trigger' | 'action') =>
  KINDS[of](part.kind)!
    .words(part, NAMES)
    .map((w) => ('chip' in w ? w.chip : w.word))
    .join(' ');

describe('triggers', () => {
  it('Connected Content Changed keeps to one source when it names one, and waits five minutes', () => {
    const def = KINDS.trigger('connected_changed')!;
    const one = { kind: 'connected_changed', source: 'd1', name: 'Autumn News' };
    expect(def.matches(one, event({ 'source.id': 'd1' }))).toBe(true);
    expect(def.matches(one, event({ 'source.id': 'd2' }))).toBe(false);
    expect(def.matches({ kind: 'connected_changed' }, event({ 'source.id': 'd2' }))).toBe(true);
    expect(def.settle!.quietMs(one)).toBe(300_000);
    expect(chip(one, 'trigger')).toBe('“Autumn News” Changed');
    expect(def.said(one, event({ 'source.name': 'Autumn News', 'source.edits': 2 }), NAMES)).toBe(
      '“Autumn News” changed, 2 edits',
    );
  });

  it('Changes Waiting is due once a stretch, after its days, and never with nothing waiting', () => {
    const def = KINDS.trigger('changes_waiting')!;
    const day = 86_400_000;
    const due = (since: number | null) =>
      def.due!(
        { kind: 'changes_waiting', days: 7, at: '09:00' },
        { moment: 10 * day, editedAt: 0, since },
      );
    expect(due(3 * day)).toBe(String(3 * day));
    expect(due(3 * day + 1)).toBeNull();
    expect(due(null)).toBeNull();
    expect(read({ trigger: { kind: 'changes_waiting', days: 91, at: '09:00' } })).toMatchObject({
      path: 'trigger.days',
    });
  });

  it('a publish starts rules whoever made it; nobody is behind the other two', () => {
    expect(['site_published', 'publish_failed'].map((k) => KINDS.trigger(k)!.fromRules)).toEqual([
      true,
      true,
    ]);
    expect(
      ['connected_changed', 'changes_waiting'].map((k) => KINDS.trigger(k)!.personless),
    ).toEqual([true, true]);
  });
});

describe('steps', () => {
  it('Publish Site says where it would go and what it would send, and when it would do nothing', () => {
    const would = (values: Record<string, string>) =>
      KINDS.action('publish_site')!.would(
        { kind: 'publish_site' },
        {
          names: NAMES,
          fill: (t) => t.replace(/{{(.*?)}}/g, (_m, k: string) => values[k] ?? ''),
        },
      );
    const address = 'https://www.livesites.app/live/harbour/';
    expect(would({ 'site.address': address, 'site.changes': 'Home and Menu' })).toBe(
      `Would publish Home and Menu to ${address}`,
    );
    expect(would({ 'site.address': address })).toBe(
      `Would do nothing: nothing new to publish to ${address}`,
    );
    expect(would({})).toContain('published once by hand first');
  });

  it('Show or Hide a Section reads its section and the devices it stays off on, and says neither to a reader', () => {
    const step = {
      kind: 'show_section',
      section: 's1',
      show: false,
      name: 'Winter Offer',
      except: ['phone'],
    };
    const ok = read({ steps: [step] });
    expect(ok).toMatchObject({ body: { steps: [step] } });
    expect(chip(step, 'action')).toBe('Hide “Winter Offer”');
    expect(read({ steps: [{ kind: 'show_section', section: '', show: true }] })).toMatchObject({
      path: 'steps.0.section',
    });
    expect(read({ steps: [{ ...step, show: 'yes' }] })).toMatchObject({ path: 'steps.0.show' });
    expect(read({ steps: [{ ...step, except: ['watch'] }] })).toMatchObject({
      path: 'steps.0.except',
    });
    const stamp = { by: { id: 'u', name: 'A', color: '' }, at: 1 };
    const summary = itemRuleSummary(
      { ...base, steps: [step], id: 'r', enabled: true, made: stamp, edited: stamp },
      KINDS,
      NAMES,
    );
    expect(JSON.stringify(summary)).not.toContain('Winter Offer');
  });

  it('both stand inside an If / Else', () => {
    const branch = {
      kind: 'if',
      conditions: [{ kind: 'site_problems' }],
      then: [{ kind: 'email', to: { owner: true }, subject: 'S', body: '{{site.problems}}' }],
      else: [{ kind: 'publish_site' }],
    };
    expect(read({ steps: [branch] })).toHaveProperty('body');
  });
});

describe('conditions', () => {
  const holds = (kind: string, n: string, not?: true) =>
    KINDS.condition(kind)!.holds({ kind, ...(not ? { not } : {}) }, {
      value: () => n,
    } as unknown as ItemHoldContext);

  it('hold on what the room counted, or, with Not, on nothing', () => {
    expect(holds('site_unpublished', '3')).toEqual({
      ok: true,
      text: '3 changes wait to be published',
    });
    expect(holds('site_unpublished', '0')).toEqual({
      ok: false,
      text: 'Nothing waits to be published',
    });
    expect(holds('site_problems', '', true)).toEqual({
      ok: true,
      text: 'No check would stop a publish',
    });
    expect(holds('site_problems', '1', true)).toEqual({
      ok: false,
      text: '1 thing would stop a publish',
    });
  });
});

describe('the shortcuts’ rules', () => {
  const made = { timeZone: 'Europe/London', rules: [] as { id: string; name: string }[] };
  const when = { on: '2027-01-14', at: '09:00' };
  const section = { id: 's1', name: 'Winter Offer' };
  const later = publishLaterRule(when, made);
  const weekly = publishWeeklyRule({ day: 5, at: '17:00' }, made);
  const news = republishRule({ id: 'd1', name: 'Autumn News' }, made);
  const dates = sectionDatesRule(
    section,
    { from: when, until: { on: '2027-02-14', at: '09:00' } },
    made,
  );
  const all = [later, weekly, news, dates];

  it('are rules the api saves, in the person’s time zone, with a name no other rule has', () => {
    for (const rule of all) expect(readItemRule(rule, KINDS)).toEqual({ body: rule });
    expect(all.map((r) => r.name)).toEqual([
      'Publish on 14 Jan 2027',
      'Publish Every Friday',
      'Republish When Autumn News Changes',
      'Show Winter Offer Between Dates',
    ]);
    expect(
      publishWeeklyRule(
        { day: 5, at: '17:00' },
        { ...made, rules: [{ id: 'a', name: 'publish every friday' }] },
      ).name,
    ).toBe('Publish Every Friday 2');
    const long = republishRule({ id: 'd', name: 'x'.repeat(200) }, made);
    expect(readItemRule(long, KINDS)).toHaveProperty('body');
  });

  it('are each found among the others by what they do, whatever they are called', () => {
    const renamed = all.map((r) => ({ ...r, name: 'Mine' }));
    expect(publishTimeRule(renamed, 'later')).toEqual({ rule: renamed[0], own: true });
    expect(publishTimeRule(renamed, 'schedule')).toEqual({ rule: renamed[1], own: true });
    expect(republishRuleOf(renamed, 'd1')).toEqual({ rule: renamed[2], own: true });
    expect(sectionDatesRuleOf(renamed, 's1')).toEqual({ rule: renamed[3], own: true });
    expect(republishRuleOf(renamed, 'd2')).toBeNull();
    expect(sectionDatesRuleOf(renamed, 's2')).toBeNull();
  });

  it('are no longer a form’s to change once they do more, and gone once they do something else', () => {
    const email = { kind: 'email', to: { owner: true }, subject: 'S', body: 'B' };
    const more = { ...weekly, steps: [...weekly.steps, email] };
    expect(publishTimeRule([more], 'schedule')).toEqual({ rule: more, own: false });
    const daily = { ...weekly, trigger: { kind: 'scheduled', every: 'day', at: '09:00' } };
    expect(publishTimeRule([daily], 'schedule')).toEqual({ rule: daily, own: false });
    expect(publishTimeRule([{ ...weekly, steps: [email] }], 'schedule')).toBeNull();
    const any = { ...news, trigger: { kind: 'connected_changed' } };
    expect(republishRuleOf([any], 'd1')).toEqual({ rule: any, own: false });
    // Its own rule wins over a wider one.
    expect(republishRuleOf([any, news], 'd1')).toEqual({ rule: news, own: true });
    const hides = { ...dates, steps: [{ ...dates.steps[0]!, show: false }] };
    expect(sectionDatesRuleOf([hides], 's1')).toEqual({ rule: hides, own: false });
    // One made before it could go live by itself is still its own, and written as it was.
    const before = sectionDatesRule({ ...section, draft: true }, { from: when, until: null }, made);
    expect(before.steps.map((s) => s.kind)).toEqual(['show_section', 'publish_site']);
    expect(before.steps[0]).not.toHaveProperty('live');
    expect(sectionDatesRuleOf([before], 's1')).toEqual({ rule: before, own: true });
  });

  it('count the next weekday from the day after today', () => {
    // 14 January 2027 is a Thursday.
    expect([5, 4, 1].map((d) => nextWeekday('2027-01-14', d))).toEqual([
      '2027-01-15',
      '2027-01-21',
      '2027-01-18',
    ]);
  });
});
