import { describe, expect, it, vi } from 'vitest';
import type { AnswerCard } from '@livesites/design/automations';
import type { Env } from '../types';
import { makeCard, planReachable } from './answer-card';
import { placeAfter } from './enquiry-keeper';
import { standingOf, type PlaceRecord, type RuleRecord } from './enquiry-state';

const place = (state: PlaceRecord['state'], more = {}): PlaceRecord => ({
  rule: 'r1',
  label: 'x',
  state,
  at: 1,
  ...more,
});
const done: RuleRecord = { result: 'done', paid: true };

describe('an enquiry’s state', () => {
  it('is Sent only once every place was reached and every rule ended', () => {
    expect(standingOf({ r1: done }, { a: place('sent'), b: place('sent') }).state).toBe('sent');
    expect(standingOf({ r1: done, r2: { result: 'no_match' } }, { a: place('sent') }).state).toBe(
      'sent',
    );
    // Between two places: a restart here must be found.
    expect(standingOf({ r1: { paid: true } }, { a: place('sent') }).state).toBe('new');
    expect(standingOf({ r1: done }, { a: place('sent'), b: place('sending') }).state).toBe('new');
  });

  it.each([
    ['failed', { r1: done }, { a: place('sent'), b: place('failed') }],
    ['month', { r1: done }, { a: place('sent'), b: place('month') }],
    ['unsure', { r1: done }, { a: place('unsure') }],
    ['month', { r1: { why: 'month' } }, {}],
    ['month', { r1: done, r2: { why: 'month' } }, { a: place('sent') }],
    ['access', { r1: { why: 'access' } }, { a: place('failed') }],
    ['no_match', { r1: { result: 'no_match' } }, {}],
    ['waiting', { r1: { result: 'waiting' } }, {}],
  ] as const)('is Not Sent for %s', (reason, rules, places) => {
    expect(standingOf(rules, places)).toEqual({ state: 'unsent', reason, retryAt: null });
  });

  it('is tried again at the first limit to lift, and only for a limit', () => {
    expect(
      standingOf(
        { r1: done },
        { a: place('limit', { until: 90 }), b: place('limit', { until: 50 }) },
      ),
    ).toEqual({ state: 'unsent', reason: 'limit', retryAt: 50 });
    expect(standingOf({ r1: { why: 'day', until: 70 } }, {})).toMatchObject({ retryAt: 70 });
  });
});

it('a place stands as its step ended', () => {
  const after = (o: object, any = false) => placeAfter({ ok: true, text: 't', ...o }, any).state;
  expect(after({})).toBe('sent');
  expect(after({ ok: false })).toBe('failed');
  expect(after({ ok: false, unsure: true })).toBe('unsure');
  expect(after({ ok: false, month: true })).toBe('month');
  expect(after({ reached: ['a'], limit: { until: 1 } }, true)).toBe('limit');
  // Everybody it was for has unsubscribed: it reached nobody, so it is not Sent.
  expect(after({ reached: [] })).toBe('failed');
  expect(after({ reached: ['a'] }, true)).toBe('sent');
});

describe('a card through liveplanner’s door', () => {
  const step = {
    kind: 'answer_card',
    planId: 'p',
    planName: 'Leads',
    cardTypeId: 't',
    status: 's',
  } as AnswerCard;
  const o = {
    person: 'user_a',
    siteId: 's1',
    siteName: 'Bakery',
    answers: [{ id: 'f', label: 'Name', kind: 'text', value: 'Ada' }],
    key: 'enquiry:1:card:p',
  };
  const env = (answer: () => Promise<Response>, over = {}) =>
    ({
      LIVEPLANNER_KEY: 'k',
      LIVEPLANNER_API: { fetch: vi.fn(answer) },
      ...over,
    }) as unknown as Env;
  const status = (n: number, body = '{}') => env(async () => new Response(body, { status: n }));

  it('says what stopped it, by the plan’s name', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const text = async (e: Env) => {
      const out = await makeCard(e, step, o);
      return [out.ok, out.text];
    };
    expect(await text(status(201))).toEqual([true, 'Made a card in “Leads”']);
    expect((await text(status(403)))[1]).toContain('can’t be reached');
    expect((await text(status(409)))[1]).toContain('no such card type');
    expect((await text(status(413)))[1]).toContain('is full');
    expect((await text(status(503)))[0]).toBe(false);
    expect((await text(env(async () => Promise.reject(new Error('down')))))[1]).toContain(
      'Couldn’t reach',
    );
    expect((await text(env(async () => new Response(), { LIVEPLANNER_KEY: undefined })))[0]).toBe(
      false,
    );
    expect((await makeCard(status(201), { ...step, status: '' }, o)).ok).toBe(false);
    expect((await makeCard(status(201), step, { ...o, person: null })).ok).toBe(false);
  });

  it('says a plan can’t be reached only when liveplanner says so', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await planReachable(status(200), step, 'user_a', 's1')).toBe(true);
    expect(await planReachable(status(403), step, 'user_a', 's1')).toBe(false);
    expect(
      await planReachable(status(503, '{"error":"not_checked"}'), step, 'user_a', 's1'),
    ).toBeNull();
  });
});
