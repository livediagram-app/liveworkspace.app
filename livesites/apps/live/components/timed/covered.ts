// The words a person edits while a rule covers them (docs/specs/040-publishing/timed-changes.md "These Words Are
// Covered"): which of the draft's parts differ from what was published under a change that is showing, so a publish
// asks once which should show. Pure.
import { readPart, sameValue, type PartValue, type Site } from '@livesites/design/site';
import type { TimedChange, TimedPartView } from '@livesites/api-schema/publish';

export type Covered = {
  key: string;
  rule: string;
  ruleName: string;
  name: string;
  until: number | null;
  timeZone: string;
  before: PartValue;
  showing: PartValue;
  yours: PartValue;
};

const isPart = (
  p: TimedPartView,
): p is TimedPartView & { kind: 'text' | 'link' | 'picture'; sectionId: string; nodeId: string } =>
  (p.kind === 'text' || p.kind === 'link' || p.kind === 'picture') &&
  p.sectionId !== undefined &&
  p.nodeId !== undefined;

/** The parts that show a rule's words now, by what the page's own say. */
export function coveredNow(changes: readonly TimedChange[]) {
  return changes
    .filter((c) => c.state === 'showing')
    .flatMap((c) =>
      c.parts.flatMap((p) => (isPart(p) && !p.gone && !p.mine ? [{ change: c, part: p }] : [])),
    );
}

/** What a publish would ask about: each covered part whose own words were changed since. */
export function coveredEdits(site: Site | null, changes: readonly TimedChange[]): Covered[] {
  if (!site) return [];
  const out = new Map<string, Covered>();
  for (const { change, part } of coveredNow(changes)) {
    const yours = readPart(site, {
      sectionId: part.sectionId,
      nodeId: part.nodeId,
      field: part.kind,
    });
    if (yours === undefined || part.was === undefined) continue;
    if (sameValue(yours, part.was) || sameValue(yours, part.now)) continue;
    // Two on one part: the last to go up is the one that shows.
    out.set(part.key, {
      key: part.key,
      rule: change.rule,
      ruleName: change.name,
      name: part.name ?? 'Words',
      until: change.until,
      timeZone: change.timeZone,
      before: part.was,
      showing: part.now ?? null,
      yours,
    });
  }
  return [...out.values()];
}
