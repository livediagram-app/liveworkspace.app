// docs/specs/013-workspace/automations.md "Shortcuts", "States": what each place says of its rule.
import { describe, expect, it } from 'vitest';
import { RUNS_USED } from '@liveworkspace/automations';
import type { StoppedPublish } from '@livesites/api-schema/publish';
import { publishRulesOf } from './publish-rules';
import { republishPlan } from './republish';
import { changedRule } from './rule-edit';
import { sectionTags } from './section-tags';
import { listedRule, PUBLISH } from './shortcut-testing';
import {
  momentWords,
  nextPublishWords,
  publishesWhen,
  sectionDatesWords,
  shortcutState,
  showingFor,
  stoppedWords,
} from './shortcut-words';

const GB = 'en-GB';
const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();
// A Monday.
const NOW = at(2027, 1, 11, 11);
const weekly = (over: object = {}) =>
  listedRule({
    trigger: { kind: 'scheduled', every: 'week', days: [5], at: '17:00' },
    steps: [PUBLISH],
    stats: { lastRunAt: null, nextAt: at(2027, 1, 15, 17), runsThisWeek: 0, failuresInARow: 0 },
    ...over,
  });
const onDate = (over: object = {}, trigger: object = {}) =>
  listedRule({
    trigger: { kind: 'on_date', on: '2027-01-14', at: '09:00', ...trigger },
    steps: [PUBLISH],
    stats: { lastRunAt: null, nextAt: at(2027, 1, 14, 9), runsThisWeek: 0, failuresInARow: 0 },
    ...over,
  });

describe('when it publishes', () => {
  it('says the day and the time, and whose clock where it is not the reader’s', () => {
    expect(publishesWhen(weekly(), 'Europe/London', GB)).toBe('Publishes every Friday at 17:00');
    expect(publishesWhen(onDate(), 'Europe/London', GB)).toBe(
      'Publishes on Thursday 14 January at 09:00',
    );
    expect(publishesWhen(weekly(), 'Asia/Tokyo', GB)).toBe(
      'Publishes every Friday at 17:00 (Europe/London)',
    );
  });
  it('says what goes', () => {
    expect(nextPublishWords(weekly(), 3, GB)).toBe('Next: 15 January, with the 3 changes waiting.');
    expect(nextPublishWords(weekly(), 1, GB)).toBe('Next: 15 January, with the change waiting.');
    expect(nextPublishWords(weekly(), 0, GB)).toBe('Next: 15 January, if anything is new.');
    expect(nextPublishWords(onDate(), 0, GB)).toBe('Once, with everything changed by then.');
  });
});

describe('its state', () => {
  const stopped = (over: Partial<StoppedPublish> = {}): StoppedPublish => ({
    at: at(2027, 1, 8, 17),
    ruleId: 'r1',
    rule: 'Rule',
    error: 'checks_failed',
    message: 'Fix these first',
    problems: [
      { code: 'link', route: '/menu', message: '2 links on Menu lead nowhere', blocking: true },
    ],
    ...over,
  });
  it('is on while nothing is wrong', () => {
    expect(shortcutState(weekly(), {}, NOW, GB)).toEqual({ kind: 'on' });
  });
  it('is paused, by failures or by its author losing the site', () => {
    expect(
      shortcutState(weekly({ enabled: false, paused: { reason: 'x', at: 1 } }), {}, NOW, GB),
    ).toMatchObject({ kind: 'paused', title: 'Paused after 10 failures in a row' });
    expect(
      shortcutState(
        weekly({ enabled: false, paused: { reason: 'Stopped: no access to this site', at: 1 } }),
        { stopped: stopped() },
        NOW,
        GB,
      ),
    ).toMatchObject({ kind: 'access', title: 'Paused: Priya can’t edit this site now' });
  });
  it('is stopped only by its own publish, said by when it was', () => {
    expect(shortcutState(weekly(), { stopped: stopped() }, NOW, GB)).toEqual({
      kind: 'stopped',
      title: 'Friday’s publish was stopped',
      line: '2 links on Menu lead nowhere. The live site is as it was.',
    });
    expect(
      shortcutState(weekly(), { stopped: stopped({ at: at(2027, 1, 11, 10, 42) }) }, NOW, GB),
    ).toMatchObject({ title: 'The 10:42 publish was stopped' });
    expect(shortcutState(weekly(), { stopped: stopped({ ruleId: 'r2' }) }, NOW, GB)).toEqual({
      kind: 'on',
    });
    expect(shortcutState(weekly({ enabled: false }), { stopped: stopped() }, NOW, GB).kind).toBe(
      'off',
    );
  });
  it('says the first two reasons and how many more', () => {
    const problems = ['One', 'Two', 'Three', 'Four'].map((message) => ({
      code: 'x',
      route: null,
      message,
      blocking: true,
    }));
    expect(stoppedWords({ message: '', problems })).toBe(
      'One. Two. And 2 more. The live site is as it was.',
    );
    expect(stoppedWords({ message: 'livedocuments didn’t answer', problems: [] })).toBe(
      'livedocuments didn’t answer. The live site is as it was.',
    );
  });
  it('says a time that had nothing to do, and the month’s runs used', () => {
    expect(
      shortcutState(
        weekly(),
        { skip: { at: at(2027, 1, 8, 17), reason: 'Nothing new to publish' } },
        NOW,
        GB,
      ),
    ).toEqual({ kind: 'skipped', line: 'Last Friday was skipped: nothing new to publish.' });
    const spent = {
      kind: 'spent',
      title: 'This month’s automation runs are used',
      line: 'It starts again on 1 February. Publishing by hand still works.',
    };
    expect(shortcutState(weekly(), { spent: true }, NOW, GB)).toEqual(spent);
    expect(shortcutState(weekly(), { skip: { at: NOW, reason: RUNS_USED } }, NOW, GB)).toEqual(
      spent,
    );
  });
  it('says a moment as today, yesterday or its day', () => {
    expect(momentWords(at(2027, 1, 11, 10, 42), NOW, GB)).toBe('today at 10:42');
    expect(momentWords(at(2027, 1, 10, 10, 42), NOW, GB)).toBe('yesterday at 10:42');
    expect(momentWords(at(2027, 1, 3, 10, 42), NOW, GB)).toBe('3 January at 10:42');
  });
});

describe('a section’s dates', () => {
  const dates = { on: '2027-01-14', at: '09:00', until: { on: '2027-02-14', at: '09:00' } };
  it('say what comes next, and when both have gone', () => {
    expect(sectionDatesWords(dates, at(2027, 1, 14, 9), NOW, false, GB)).toEqual({
      title: 'Shows 14 January to 14 February',
      line: 'Goes up Thu 14 January at 09:00. The site publishes both times.',
      over: false,
    });
    expect(sectionDatesWords(dates, at(2027, 2, 14, 9), NOW, true, GB).line).toBe(
      'Comes down Sun 14 February at 09:00. The site publishes then.',
    );
    expect(sectionDatesWords(dates, null, NOW, false, GB)).toMatchObject({
      title: 'Showed 14 January to 14 February',
      over: true,
    });
    expect(
      sectionDatesWords({ on: '2027-01-14', at: '09:00' }, at(2027, 1, 14, 9), NOW, false, GB),
    ).toMatchObject({ title: 'Shows from 14 January' });
  });
  it('count the days it shows for', () => {
    expect(showingFor('2027-01-14', '2027-02-14')).toBe('Showing for 31 days');
    expect(showingFor('2027-01-14', '2027-01-15')).toBe('Showing for 1 day');
    expect(showingFor('2027-01-14', '2027-01-14')).toBe('Showing for part of a day');
  });
  it('put the day on the faded tag until it goes up, and never after', () => {
    const show = { kind: 'show_section', section: 's1', show: true };
    const rule = (nextAt: number | null, enabled = true) =>
      onDate(
        { steps: [show, PUBLISH], enabled, stats: { nextAt } },
        { until: { on: '2027-02-14', at: '09:00' } },
      );
    expect([...sectionTags([rule(at(2027, 1, 14, 9))], GB)]).toEqual([['s1', 'Shows 14 January']]);
    expect(sectionTags([rule(at(2027, 2, 14, 9))], GB).size).toBe(0);
    expect(sectionTags([rule(at(2027, 1, 14, 9), false), rule(null)], GB).size).toBe(0);
  });
});

describe('which rules the panel speaks for', () => {
  it('leaves out a day that has gone, and offers it to be set again', () => {
    const gone = onDate({ id: 'old', stats: { nextAt: null } });
    const next = onDate({ id: 'new' });
    expect(publishRulesOf([gone, next, weekly({ id: 'w' })], NOW)).toMatchObject({
      later: { rule: { id: 'new' }, own: true },
      schedule: { rule: { id: 'w' }, own: true },
      done: { id: 'old' },
    });
    // One that was stopped still has something to say.
    expect(publishRulesOf([gone], NOW, { ruleId: 'old' } as StoppedPublish).later?.rule.id).toBe(
      'old',
    );
  });
});

describe('a rule set again', () => {
  const make = (day: string, rules: readonly { name: string }[]) => ({
    ...weekly(),
    name: rules.some((r) => r.name === `Publish ${day}`) ? `Publish ${day} 2` : `Publish ${day}`,
  });
  it('keeps a name the person gave it, and follows the choice until then', () => {
    const held = { id: 'r1', name: 'Publish Friday', chain: true };
    expect(changedRule(held, 'Friday', 'Monday', [held], make)).toMatchObject({
      name: 'Publish Monday',
      chain: true,
    });
    expect(changedRule({ ...held, name: 'Weekly Send' }, 'Friday', 'Monday', [], make).name).toBe(
      'Weekly Send',
    );
    expect(
      changedRule({ ...held, name: 'Publish Friday 2' }, 'Friday', 'Monday', [], make).name,
    ).toBe('Publish Monday');
    expect(changedRule(null, null, 'Monday', [], make).name).toBe('Publish Monday');
  });
});

describe('Republish When This Changes, as Connect applies it', () => {
  const about = (source: string | undefined, over: object = {}) =>
    listedRule({
      trigger: { kind: 'connected_changed', ...(source ? { source } : {}) },
      steps: [PUBLISH],
      ...over,
    });
  const source = { id: 'a1', name: 'Journal' };
  const left = { id: 'a0', name: 'Old' };
  it('makes one, turns one on, or turns it off', () => {
    expect(republishPlan([], { source, left: null, want: true })).toEqual({ write: null });
    expect(
      republishPlan([about('a1', { enabled: false })], { source, left: null, want: true }),
    ).toMatchObject({ on: { id: 'r1' } });
    expect(republishPlan([about('a1')], { source, left: null, want: true })).toBeNull();
    expect(republishPlan([about('a1')], { source, left: null, want: false })).toMatchObject({
      off: { id: 'r1' },
    });
    // One about anything the site shows covers it, and is not this switch's to turn off.
    expect(republishPlan([about(undefined)], { source, left: null, want: true })).toBeNull();
    expect(republishPlan([about(undefined)], { source, left: null, want: false })).toBeNull();
  });
  it('follows a section to its new source once nothing shows the old one', () => {
    expect(republishPlan([about('a0')], { source, left, want: null })).toMatchObject({
      write: { id: 'r1' },
    });
    expect(
      republishPlan([about('a0', { enabled: false })], { source, left, want: null }),
    ).toBeNull();
    expect(republishPlan([], { source, left, want: null })).toBeNull();
  });
});
