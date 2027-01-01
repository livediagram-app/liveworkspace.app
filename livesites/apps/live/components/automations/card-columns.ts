// The columns and cards the site shows of its plans, for "A card moves to" (docs/specs/013-workspace/automations.md
// "Triggers of its own"): from what the editor has read of them already, as the person looking.
import { useMemo } from 'react';
import type { ConnectedCards } from '@liveworkspace/connected-content';
import { isConnected } from '@livesites/design/site';
import { useConnected } from '@/components/site/connected/connected-store';
import { useSite } from '@/components/site/useSite';

export type CardColumns = {
  columns: readonly string[];
  cards: readonly { id: string; title: string }[];
};

/** `source`: one plan, or null for every one the site shows. */
export function useCardColumns(source: string | null): CardColumns {
  const { site } = useSite();
  const reads = useConnected(site);
  return useMemo(() => {
    const columns = new Set<string>();
    const cards = new Map<string, { id: string; title: string }>();
    for (const s of site?.sections ?? []) {
      if (!isConnected(s) || s.source.kind !== 'cards') continue;
      if (source !== null && s.source.itemId !== source) continue;
      const read = reads[s.id] as ConnectedCards | undefined;
      if (!read || typeof read !== 'object' || read.kind !== 'cards') continue;
      const names = new Map(read.columns.map((c) => [c.status, c.name] as const));
      for (const name of names.values()) columns.add(name);
      for (const c of read.cards) {
        if (!names.has(c.status) && c.status) columns.add(c.status);
        const title = c.values[read.slots['title'] ?? 'title'];
        cards.set(c.id, { id: c.id, title: typeof title === 'string' ? title : '' });
      }
    }
    return { columns: [...columns], cards: [...cards.values()] };
  }, [site, reads, source]);
}
