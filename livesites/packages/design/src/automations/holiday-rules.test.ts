// The rules the timed changes' windows write (docs/specs/040-publishing/timed-changes.md "Closed for the Holidays").
import { describe, expect, it } from 'vitest';
import { readItemRule } from '@liveworkspace/automations/item';
import {
  closedWords,
  formProblem,
  siteZone,
  timedFormOf,
  timedRule,
  wrongNextYear,
  type TimedForm,
} from './holiday-rules';
import { KINDS } from './kinds';
import { isTimedRule, partsOfStep, stepAsks } from './timed';

const NOW = Date.parse('2026-12-01T10:00:00Z');
const form = (over: Partial<TimedForm> = {}): TimedForm => ({
  from: { on: '2026-12-17', at: '09:00' },
  until: { on: '2027-01-02', at: '07:00' },
  yearly: true,
  notice: { words: 'We’re closed.' },
  parts: [{ kind: 'change_part', section: 's', node: 'n', text: 'Closed' }],
  ...over,
});
const made = { timeZone: 'Europe/London', rules: [] };
const problem = (over: Partial<TimedForm>) => formProblem(form(over), 'Europe/London', NOW);

describe('the window’s rule', () => {
  it('is one the api takes, and is found again as its form', () => {
    const rule = timedRule('Closed for the Holidays', form(), made);
    const read = readItemRule(rule, KINDS);
    expect(read).toHaveProperty('body');
    expect(timedFormOf(rule)).toEqual(form());
    expect(isTimedRule(rule)).toBe(true);
    expect(timedFormOf({ ...rule, steps: [...rule.steps, { kind: 'email' }] })).toBeNull();
    expect(timedFormOf({ ...rule, conditions: [{ kind: 'site_problems' }] })).toBeNull();
  });

  it('takes the next free name, and the site’s own zone', () => {
    const rules = [{ id: '1', name: 'Closed for the Holidays' }];
    expect(timedRule('Closed for the Holidays', form(), { ...made, rules }).name).not.toBe(
      'Closed for the Holidays',
    );
    const other = { ...timedRule('A', form(), { ...made, timeZone: 'Asia/Tokyo' }), enabled: true };
    expect(siteZone([other], 'Europe/Paris')).toBe('Asia/Tokyo');
    expect(siteZone([], 'Europe/Paris')).toBe('Europe/Paris');
  });

  it('says what is wrong before it can be turned on', () => {
    expect(problem({})).toBeNull();
    expect(problem({ until: { on: '2026-12-17', at: '09:00' } })!.words).toBe(
      'Pick a date after it goes up.',
    );
    expect(problem({ until: { on: '2027-12-17', at: '09:00' } })).toMatchObject({ at: 'until' });
    expect(problem({ notice: { words: '  ' } })).toMatchObject({ at: 'words' });
    expect(problem({ notice: { words: 'x'.repeat(201) } })).toMatchObject({ at: 'words' });
    expect(problem({ notice: null, parts: [] })).toMatchObject({ at: 'parts' });
    const gone = {
      from: { on: '2026-01-01', at: '09:00' },
      until: { on: '2026-01-05', at: '09:00' },
    };
    expect(problem({ ...gone, yearly: false })!.words).toContain('has passed');
    expect(problem(gone)).toBeNull();
  });

  it('writes words that hold every year, and knows ones that won’t', () => {
    const words = closedWords(form().from, form().until);
    expect(words).toBe('We’re closed from 17 December and open again on 2 January.');
    expect(wrongNextYear(words)).toBeNull();
    expect(wrongNextYear('Back on Friday 2 January')).toBe('Friday');
    expect(wrongNextYear('See you in 2027')).toBe('2027');
  });
});

describe('what a step may hold', () => {
  const read = (step: object) =>
    readItemRule(
      {
        name: 'R',
        trigger: { kind: 'incoming_webhook' },
        conditions: [],
        steps: [step],
        chain: false,
        timeZone: 'UTC',
      },
      KINDS,
    );
  const step = (s: object) => {
    const out = read(s);
    return 'body' in out ? out.body.steps[0]! : out;
  };
  it('is words, a picture or a link, and never code or a value in an address', () => {
    for (const bad of [
      { kind: 'change_part', section: 's', node: 'n' },
      {
        kind: 'change_part',
        section: 's',
        node: 'n',
        link: { kind: 'url', url: 'javascript:alert(1)' },
      },
      {
        kind: 'change_part',
        section: 's',
        node: 'n',
        link: { kind: 'url', url: 'https://x.com/{{webhook.a}}' },
      },
      { kind: 'change_part', section: 's', node: 'n', picture: { src: 'data:text/html,x' } },
      { kind: 'show_notice', words: '' },
      { kind: 'show_notice', words: 'x'.repeat(201) },
      { kind: 'show_notice', words: 'Hi', link: { words: 'Go', to: { kind: 'script' } } },
      { kind: 'show_notice', words: '{{nope}}' },
    ])
      expect(read(bad), JSON.stringify(bad)).toHaveProperty('error');
  });

  it('asks first for words from outside however the request sets it', () => {
    expect(step({ kind: 'show_notice', words: '{{webhook.note}}', ask: false })).toMatchObject({
      ask: true,
    });
    expect(
      step({ kind: 'change_part', section: 's', node: 'n', text: 'By {{person}}' }),
    ).toMatchObject({ ask: true });
    expect(step({ kind: 'show_notice', words: 'Closed {{now.date}}' })).not.toHaveProperty('ask');
    expect(step({ kind: 'show_notice', words: 'Closed', ask: true })).toMatchObject({ ask: true });
    expect(stepAsks({ kind: 'show_notice', words: '{{card.title}}', ask: false })).toBe(true);
  });

  it('puts up each field of a part on its own', () => {
    const parts = partsOfStep(
      { kind: 'change_part', section: 's', node: 'n', text: 'Sold {{x}}', link: null },
      (w) => w.replace('{{x}}', 'Out'),
    );
    expect(parts.map((p) => p.kind === 'part' && [p.target.field, p.now])).toEqual([
      ['text', 'Sold Out'],
      ['link', null],
    ]);
  });
});

it('a section shown for the same dates is part of the form', () => {
  const section = { kind: 'show_section', section: 's2', show: true, live: true } as const;
  const rule = timedRule('Sale or Offer', form({ section, parts: [] }), made);
  expect(rule.steps.map((s) => s.kind)).toEqual(['show_notice', 'show_section']);
  expect(readItemRule(rule, KINDS)).toHaveProperty('body');
  expect(timedFormOf(rule)).toEqual(form({ section, parts: [] }));
  expect(problem({ notice: null, section, parts: [] })).toBeNull();
  // One that changes the draft is no timed change.
  expect(timedFormOf({ ...rule, steps: [{ ...section, live: false }] })).toBeNull();
});
