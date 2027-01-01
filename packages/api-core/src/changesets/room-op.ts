// The relay payload of one changeset (each product's docs/specs/024-agents/agent-changesets.md "What the room does"). Its
// element ops ride along when their UTF-8 JSON fits the product's relay cap; past that, editors re-fetch the tab in place,
// and `touched` still names every element for the outline.

import { sha256Hex } from '@liveworkspace/api-schema/sha256';
import type { ElementOp, OpElement } from '@liveworkspace/element-model/element-ops';
import type { ChangesetCounts } from '../changeset-store';

export type ChangesetRoomOpInput<Op, TabFields> = {
  id: string;
  tabId: string;
  rev: number;
  prevRev: number | null;
  author: { name: string; color: string };
  summary: string | null;
  counts: ChangesetCounts;
  elementOps: Op[];
  agentKey?: string;
  tab?: TabFields;
  revertOf?: string | null;
};

export const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** The op, its element ops left out past `relayMaxBytes`. A product adds what else its tab changed. */
export function changesetRoomOp<E extends OpElement, TabFields>(
  input: ChangesetRoomOpInput<ElementOp<E>, TabFields>,
  relayMaxBytes: number,
) {
  const fits = byteLength(JSON.stringify(input.elementOps)) <= relayMaxBytes;
  return {
    kind: 'changeset' as const,
    tabId: input.tabId,
    id: input.id,
    rev: input.rev,
    prevRev: input.prevRev,
    author: input.author,
    ...(input.agentKey ? { agentKey: input.agentKey } : {}),
    ...(input.summary ? { summary: input.summary } : {}),
    counts: input.counts,
    ...(fits
      ? { elementOps: input.elementOps }
      : { refetch: true as const, touched: touchedIds(input.elementOps) }),
    ...(input.tab ? { tab: input.tab } : {}),
    ...(input.revertOf ? { revertOf: input.revertOf } : {}),
  };
}

function touchedIds(ops: readonly ElementOp<OpElement>[]): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.kind === 'remove') ids.add(op.id);
    else if (op.kind !== 'reorder') ids.add(op.element.id);
  }
  return [...ids];
}

/** How editors group one token's changesets into one toast without the token id reaching them: the first 12 hex
 *  characters of its SHA-256 (CS22). */
export async function agentKeyFor(tokenId: string): Promise<string> {
  return (await sha256Hex(new TextEncoder().encode(tokenId))).slice(0, 12);
}
