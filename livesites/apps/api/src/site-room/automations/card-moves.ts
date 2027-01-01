// "A card moves to" (docs/specs/013-workspace/automations.md "Triggers of its own"): a source's notice says only that
// something in it changed, so the cards the site shows are read as the rule's author, through the same check as
// everything a rule reads (connected/source-check.ts), and compared with how this rule last saw them: at its last
// run, or else as they are published. Only cards the site shows are known, and only by their title and column.
import type { ConnectedCards } from '@liveworkspace/connected-content';
import type { ItemRule } from '@liveworkspace/automations/item';
import type { ConnectedChanged } from '@livesites/design/automations';
import { publishedConnected } from '../../connected/publish-connected';
import { readCopy } from '../../publish/kept-copy';
import { metaGet, metaSet } from '../../publish/publish-schema';
import { savedSite } from '../../publish/publish-service';
import type { RuleSite } from '../../publish/rule-publish';

export type MovedCard = { id: string; title: string; column: string };
type Seen = Record<string, string>;

const titleOf = (content: ConnectedCards, card: ConnectedCards['cards'][number]): string => {
  const field = content.slots['title'] ?? 'title';
  const value = card.values[field];
  return typeof value === 'string' ? value : '';
};
const columnName = (content: ConnectedCards, status: string): string =>
  content.columns.find((c) => c.status === status)?.name ?? status;

const cardsOf = (contents: readonly unknown[]): MovedCard[] => {
  const out = new Map<string, MovedCard>();
  for (const c of contents as (ConnectedCards | undefined)[])
    if (c?.kind === 'cards')
      for (const card of c.cards)
        out.set(card.id, {
          id: card.id,
          title: titleOf(c, card),
          column: columnName(c, card.status),
        });
  return [...out.values()];
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The card that moved to the trigger's column since this rule last looked, the last one drawn where several did; null
 *  for none. What it saw is kept for the next time. */
export async function movedCard(
  site: RuleSite,
  rule: ItemRule,
  source: unknown,
): Promise<MovedCard | null> {
  const { moves, source: one } = rule.trigger as unknown as ConnectedChanged;
  const pc = await site.pc();
  const saved = pc && (await savedSite(pc.db, pc.siteId));
  if (!moves || !pc || !saved || !pc.connected) return null;
  const about = one ?? (typeof source === 'string' ? source : undefined);
  const sections = publishedConnected(saved).filter(
    (s) => s.source.kind === 'cards' && (about === undefined || s.source.itemId === about),
  );
  const reader = pc.connected;
  const read = await Promise.all(
    sections.map((s) =>
      reader.read(s.source as Parameters<typeof reader.read>[0]).catch(() => undefined),
    ),
  );
  const now = cardsOf(read);
  // Nothing could be read: what it saw last still stands.
  if (read.every((c) => c === undefined)) return null;
  const key = `cards:${rule.id}`;
  const kept = await metaGet(pc.db, key);
  const seen: Seen = kept
    ? (JSON.parse(kept) as Seen)
    : await published(
        site,
        sections.map((s) => s.id),
      );
  await metaSet(pc.db, key, JSON.stringify(Object.fromEntries(now.map((c) => [c.id, c.column]))));
  return (
    now
      .filter(
        (c) =>
          same(c.column, moves.to) &&
          (moves.card === undefined || moves.card === c.id) &&
          // One never seen came from a column the site doesn't show.
          (seen[c.id] === undefined ? Object.keys(seen).length > 0 : !same(seen[c.id]!, c.column)),
      )
      .at(-1) ?? null
  );
}

async function published(site: RuleSite, sections: readonly string[]): Promise<Seen> {
  const pc = await site.pc();
  const reg = pc && (await pc.registry.site(pc.siteId));
  const copy = pc && reg?.buildId ? await readCopy(pc.bucket, pc.siteId, reg.buildId) : null;
  return Object.fromEntries(
    cardsOf(sections.map((id) => copy?.connected[id])).map((c) => [c.id, c.column]),
  );
}
