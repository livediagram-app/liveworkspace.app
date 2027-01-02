// The site's timed changes as the Publish panel, the editor and the dashboard show them
// (docs/specs/040-publishing/timed-changes.md "What people see"): one card a rule, its state worked out from the rule
// and from what it has up, so every place says the same. A Participant reads the cards; what waits for a yes is an
// Editor's.
import { partKey, type TimedPart } from '@livesites/design/site';
import { isTimedRule } from '@livesites/design/automations';
import type { ItemRule } from '@liveworkspace/automations/item';
import type {
  PublishStatus,
  TimedAsk,
  TimedChange,
  TimedPartView,
} from '@livesites/api-schema/publish';
import type { SiteEnv } from '../../types';
import { ASK_FOR_MS, TIMED_DOWN_SHOWN_MS, TIMED_UP_FOR_MS } from '../constants';
import { asksKept } from './asks';
import { isYearly, plainParts, roundAfter, roundAt, writtenParts } from './rule-read';
import { checkDue } from './timed-record';
import { timedRecords, type TimedRecord } from './timed-store';
import { metaGet } from '../publish-schema';

/** A start this recent may still be on its way up. */
const GRACE_MS = 3 * 60_000;

export const partView = (p: TimedPart, r?: Pick<TimedRecord, 'gone' | 'mine'>): TimedPartView => {
  const key = partKey(p);
  const marks = {
    ...(r?.gone?.includes(key) ? { gone: true as const } : {}),
    ...(r?.mine?.includes(key) ? { mine: true as const } : {}),
  };
  if (p.kind === 'notice') return { key, kind: 'notice', notice: p.notice, ...marks };
  return {
    key,
    kind: p.target.field,
    sectionId: p.target.sectionId,
    nodeId: p.target.nodeId,
    now: p.now,
    ...(p.name ? { name: p.name } : {}),
    ...(p.was === undefined ? {} : { was: p.was }),
    ...marks,
  };
};

/** One rule's card, or null when it has nothing to show: off and never up, or over for more than a week. */
export function timedCard(
  rule: ItemRule,
  r: TimedRecord | null,
  now: number,
  site: { live: boolean; checked: string | null },
): TimedChange | null {
  const last = roundAt(rule, now);
  const next = roundAfter(rule, now);
  const active = r && ['up', 'lowering', 'raising', 'waiting'].includes(r.phase);
  const parts = active || (r && !next) ? r.parts : writtenParts(rule);
  const base = {
    rule: rule.id,
    name: rule.name,
    by: rule.edited.by.name || null,
    from: null,
    until: null,
    next: null,
    yearly: isYearly(rule),
    timeZone: rule.timeZone,
    parts: parts.map((p) => partView(p, r ?? undefined)),
  } satisfies Omit<TimedChange, 'state'>;
  if (r && active) {
    const shown = {
      ...base,
      from: r.moment,
      until: r.until,
      next: next?.from ?? null,
      // Late is counted from when it could first have gone up: a rule saved inside its own dates isn't late for the
      // start that had passed.
      ...(r.upAt === undefined
        ? {}
        : { upAt: r.upAt, lateMs: Math.max(0, r.upAt - Math.max(r.moment, r.editedAt)) }),
    };
    const failing = {
      ...(r.tries === undefined ? {} : { tries: r.tries }),
      ...(r.failedAt === undefined ? {} : { failedAt: r.failedAt }),
      ...(r.reason ? { reason: r.reason } : {}),
      ...(r.due === null ? {} : { tryAt: r.due }),
    };
    if (r.phase === 'waiting') return { ...shown, state: 'waiting', waits: r.waits ?? 'not_live' };
    if (r.phase === 'raising')
      return {
        ...shown,
        ...failing,
        state: 'trying',
        ...(r.failedAt === undefined
          ? {}
          : { tryUntil: Math.min(r.failedAt + TIMED_UP_FOR_MS, r.until ?? Infinity) }),
      };
    if (!site.live) return { ...shown, state: 'waiting', waits: 'not_live' };
    return r.phase === 'lowering'
      ? { ...shown, ...failing, state: 'stuck' }
      : { ...shown, state: 'showing' };
  }
  const allGone = !!r?.gone?.length && r.gone.length === r.parts.length;
  if (allGone)
    return {
      ...base,
      parts: r.parts.map((p) => partView(p, r)),
      state: 'gone',
      from: r.moment,
      until: r.until,
      next: next?.from ?? null,
      ...(r.reason ? { reason: r.reason } : {}),
    };
  if (
    r?.phase === 'down' &&
    r.downAt !== undefined &&
    now - r.downAt < TIMED_DOWN_SHOWN_MS &&
    rule.enabled
  )
    return {
      ...base,
      parts: r.parts.map((p) => partView(p, r)),
      state: 'down',
      from: r.moment,
      until: r.until,
      next: next?.from ?? null,
      downAt: r.downAt,
      ...(r.upAt === undefined ? {} : { upAt: r.upAt }),
    };
  // Its time came and it never went up: said by what was kept, or by there being nothing kept of it at all.
  const ahead = last && (last.until === null || last.until > now);
  const untold =
    rule.enabled &&
    last &&
    (!r || r.moment < last.from) &&
    rule.edited.at < last.from &&
    now - last.from > GRACE_MS &&
    (ahead || !next) &&
    plainParts(rule, last.from, { name: '', url: '' }) !== null;
  if (r?.phase === 'missed' || untold) {
    const from = r?.phase === 'missed' ? r.moment : last!.from;
    const until = r?.phase === 'missed' ? r.until : last!.until;
    const over = until !== null && until <= now;
    // Once its end has gone and another is coming, what comes is what matters.
    if (!(over && next))
      return {
        ...base,
        state: 'missed',
        from,
        until,
        next: next?.from ?? null,
        reason: r?.phase === 'missed' ? r.reason : 'The site couldn’t be reached at its time',
        ...(over ? {} : { canPutUp: true as const }),
      };
  }
  if (!next) return null;
  const check = checkDue(rule, now);
  return {
    ...base,
    state: !rule.enabled ? 'off' : site.live ? 'coming' : 'waiting',
    ...(rule.enabled && !site.live ? { waits: 'not_live' as const } : {}),
    from: next.from,
    until: next.until,
    ...(check && check.at <= now && site.checked !== String(next.from)
      ? { check: true as const }
      : {}),
  };
}

const ORDER: readonly TimedChange['state'][] = [
  'stuck',
  'trying',
  'gone',
  'missed',
  'showing',
  'waiting',
  'coming',
  'down',
  'off',
];
const meets = (a: TimedChange, b: TimedChange): boolean => {
  const end = (c: TimedChange) => c.until ?? Infinity;
  const start = (c: TimedChange) => c.from ?? 0;
  return start(a) < end(b) && start(b) < end(a);
};
const OPEN: ReadonlySet<TimedChange['state']> = new Set(['showing', 'coming', 'trying', 'waiting']);

/** Every card, what needs someone first and then the next to happen; each says what else covers the same thing. */
export async function timedStatus(
  env: SiteEnv,
  input: { live: boolean; edit: boolean },
  now = Date.now(),
): Promise<Pick<PublishStatus, 'timed' | 'asks'>> {
  const engine = env.AUTOMATIONS;
  if (!engine) return {};
  const db = env.SITE_DB;
  const rules = engine.store.list().filter(isTimedRule);
  const records = new Map((await timedRecords(db)).map((r) => [r.rule, r]));
  const cards: TimedChange[] = [];
  for (const rule of rules) {
    const checked = isYearly(rule) ? await metaGet(db, `timed_right:${rule.id}`) : null;
    const card = timedCard(rule, records.get(rule.id) ?? null, now, { live: input.live, checked });
    if (card) cards.push(card);
  }
  for (const card of cards) {
    if (!OPEN.has(card.state)) continue;
    const keys = new Set(card.parts.filter((p) => !p.mine).map((p) => p.key));
    const over = cards.filter(
      (o) =>
        o !== card && OPEN.has(o.state) && meets(card, o) && o.parts.some((p) => keys.has(p.key)),
    );
    if (over.length) card.overlaps = over.map((o) => ({ rule: o.rule, name: o.name }));
  }
  cards.sort(
    (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (a.from ?? 0) - (b.from ?? 0),
  );
  const asks: TimedAsk[] = input.edit
    ? (await asksKept(db))
        .filter((a) => a.state === 'waiting' || now - (a.saidAt ?? a.at) < ASK_FOR_MS)
        .map((a) => ({
          id: a.id,
          rule: a.rule,
          name: a.name,
          state: a.state,
          at: a.at,
          until: a.at + ASK_FOR_MS,
          parts: a.parts.map((p) => partView(p)),
          ...(a.saidAt === undefined ? {} : { saidAt: a.saidAt, by: a.by ?? null }),
          ...(a.again ? { again: true as const } : {}),
        }))
    : [];
  return { ...(cards.length ? { timed: cards } : {}), ...(asks.length ? { asks } : {}) };
}
