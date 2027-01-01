// docs/specs/040-publishing/enquiries.md: what an enquiry and a form's settings say.
import { describe, expect, it } from 'vitest';
import type { ItemPart } from '@liveworkspace/automations/item';
import { answerCardStep, answerMessage, ownerEmail, placesOf } from '@livesites/design/automations';
import {
  cameAt,
  keptWords,
  monthStarts,
  notSentWords,
  pillOf,
  placeWords,
  replyHref,
  runsWords,
} from './enquiry-words';

const of = (...steps: ItemPart[]) => placesOf({ steps });
const plan = answerCardStep({ planId: 'p1', cardTypeId: 't', status: 's' });
const slack = answerMessage('slack', { id: 'w1', name: '#orders' });
const teams = answerMessage('teams', { id: 'w2', name: 'Sales' });

describe('what an answer costs', () => {
  it('is one run for any number of emails and plans, and one more for each message', () => {
    const month = { used: 41, limit: 250 };
    expect(runsWords(of(ownerEmail(), plan), month)).toBe(
      '1 run for each answer. 41 of 250 used this month.',
    );
    expect(runsWords(of(ownerEmail(), slack), month)).toBe(
      '2 runs for each answer: 1 for the rule, 1 for Slack. 41 of 250 used this month.',
    );
    expect(runsWords(of(slack, teams), null)).toBe(
      '3 runs for each answer: 1 for the rule, 1 for Slack and 1 for Teams.',
    );
  });
  it('says nothing with nowhere to send', () => {
    expect(runsWords([], { used: 0, limit: 250 })).toBeNull();
  });
});

describe('an enquiry', () => {
  const at = (iso: string) => new Date(iso).getTime();
  it('says when it came: the time today, the day this year, the whole date before', () => {
    const now = at('2027-06-10T18:00:00');
    expect(cameAt(at('2027-06-10T09:41:00'), now, 'en-GB')).toBe('09:41');
    expect(cameAt(at('2027-06-08T09:41:00'), now, 'en-GB')).toBe('8 Jun');
    expect(cameAt(at('2026-12-31T09:41:00'), now, 'en-GB')).toBe('31 Dec 2026');
  });
  it('wears Replied before Sent, and Sending until it has a result', () => {
    expect(pillOf({ state: 'sent', repliedAt: 5 })).toBe('replied');
    expect(pillOf({ state: 'unsent', repliedAt: 5 })).toBe('replied');
    expect(pillOf({ state: 'sent', repliedAt: null })).toBe('sent');
    expect(pillOf({ state: 'unsent', repliedAt: null })).toBe('unsent');
    expect(pillOf({ state: 'new', repliedAt: null })).toBe('sending');
  });
  it('says why it wasn’t sent and until when it is kept, and nothing of one that was', () => {
    const deleteAfter = at('2027-03-08T12:00:00');
    expect(notSentWords({ state: 'unsent', reason: 'month', deleteAfter }, 'en-GB')).toEqual({
      why: 'This month’s automation runs are used.',
      safe: 'It is safe here until 8 March 2027. Sending it on by hand uses no run.',
    });
    expect(notSentWords({ state: 'sent', reason: null, deleteAfter })).toBeNull();
  });
  it('says how each place went in words', () => {
    const p = { key: 'k', label: 'L', at: 0 };
    expect(placeWords({ ...p, state: 'limit' })).toBe('Waits for tomorrow');
    expect(placeWords({ ...p, state: 'failed', reason: 'The plan is in the Trash' })).toBe(
      'The plan is in the Trash',
    );
    expect(placeWords({ ...p, state: 'failed' })).toBe('It couldn’t be sent');
  });
  it('replies in the person’s own mail app, an address never adding a header of its own', () => {
    expect(replyHref('ana@example.com', 'Bread & Co')).toBe(
      'mailto:ana@example.com?subject=Your%20message%20to%20Bread%20%26%20Co',
    );
    expect(replyHref('a?bcc=x@y.z', '')).toBe('mailto:a%3Fbcc%3Dx@y.z?subject=Your%20message');
  });
});

it('counts what is kept, and says when a spent month starts again', () => {
  expect(keptWords(0)).toBe('');
  expect(keptWords(1)).toBe('1 answer is kept and not sent.');
  expect(keptWords(10)).toBe('10 answers are kept and not sent.');
  expect(monthStarts(Date.UTC(2026, 11, 31, 23), 'en-GB')).toBe('1 January');
});
