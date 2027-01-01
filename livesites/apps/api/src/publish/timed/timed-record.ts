// What the keeper (timed-changes.ts) works out of a rule and its record: whose it is, its round and its check, its words
// in an email, why a publish of it failed, and the record as it stands after one.
import type { AutomationPerson } from '@liveworkspace/automations';
import type { ItemRule } from '@liveworkspace/automations/item';
import { ANONYMISED_PERSON } from '@liveworkspace/index-client';
import { partKey, readPart, sameValue, type Site, type TimedPart } from '@livesites/design/site';
import { TIMED_CHECK_BEFORE_MS } from '../constants';
import { PublishFailure } from '../publish-service';
import { problemWords, UNFINISHED } from '../run-publish';
import { isYearly, roundAfter, roundAt } from './rule-read';
import type { TimedRecord } from './timed-store';

export const author = (rule: Pick<ItemRule, 'edited'>): AutomationPerson | null =>
  rule.edited.by.id === ANONYMISED_PERSON ? null : rule.edited.by;

export const NO_SITE = { name: '', url: '' };

export const hasEnd = (rule: ItemRule, moment: number): boolean =>
  (roundAt(rule, moment)?.until ?? null) !== null;

/** When an every-year rule's words are next to be checked, and for which start: never before its first. */
export function checkDue(rule: ItemRule, now: number): { at: number; from: number } | null {
  if (!rule.enabled || !isYearly(rule)) return null;
  const next = roundAfter(rule, now);
  if (!next || !roundAt(rule, now)) return null;
  return { at: next.from - TIMED_CHECK_BEFORE_MS, from: next.from };
}

export const wordsOf = (p: TimedPart): string =>
  p.kind === 'notice'
    ? `“${p.notice.words}”`
    : typeof p.now === 'string'
      ? `${p.name ?? 'Words'}: “${p.now}”`
      : (p.name ?? '');

export function failureWords(err: unknown): string {
  if (!(err instanceof PublishFailure)) {
    console.error('[timed] publish failed', { reason: String(err) });
    return UNFINISHED;
  }
  return problemWords(err.extra.problems ?? [], err.message).replace(/\.$/, '');
}

// What is up, with nothing more to try: its own end is next.
export const settled = ({ pending: _p, ...r }: TimedRecord): TimedRecord => ({
  ...clear(r),
  due: r.phase === 'up' ? r.until : r.due,
});

export const clear = ({
  failedAt: _f,
  tries: _t,
  reason: _r,
  waits: _w,
  mailedAt: _m,
  pending: _p,
  ...rest
}: TimedRecord): TimedRecord => rest;

export const goneOf = (r: TimedRecord, gone: readonly TimedPart[]): string[] => {
  const keys = new Set(gone.map(partKey));
  return r.parts.map(partKey).filter((k) => keys.has(k));
};

// What was there, from the copy it is laid over: to show and to compare, never written back.
export function withWas(r: TimedRecord, base: Site): TimedRecord {
  return {
    ...r,
    parts: r.parts.map((p) => {
      if (p.kind === 'notice') return p;
      const was = readPart(base, p.target);
      return was === undefined || sameValue(was, p.was) ? p : { ...p, was };
    }),
  };
}
