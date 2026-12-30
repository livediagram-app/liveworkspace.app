'use client';

// A signed-in person's paired workbenches (docs/specs/013-workspace/workbench-embeds.md "Pairing"; blueprint
// "Settings > API tokens", WB46): `GET /api/workbench/pairings` once, grouped by token here, and Unpair, which
// removes the row once the api has ended that pairing. Every editor's one copy, bound to its own api client.
import { useCallback, useEffect, useMemo, useState } from 'react';

/** What a pairing is grouped and removed by; each product's own names its item too. */
type PairingBase = { id: string; tokenId: string };

const NONE: readonly never[] = [];

type WorkbenchPairingsController<WorkbenchPairing> = {
  // Every pairing the account has, in the api's order (newest first).
  list: readonly WorkbenchPairing[];
  // A token's pairings, in the api's order (newest first); none is an empty list.
  forToken: (tokenId: string) => readonly WorkbenchPairing[];
  unpair: (pairingId: string) => Promise<void>;
};

function groupByToken<WorkbenchPairing extends PairingBase>(
  pairings: readonly WorkbenchPairing[],
): Map<string, WorkbenchPairing[]> {
  const groups = new Map<string, WorkbenchPairing[]>();
  for (const p of pairings) groups.set(p.tokenId, [...(groups.get(p.tokenId) ?? []), p]);
  return groups;
}

export function createWorkbenchPairings<WorkbenchPairing extends PairingBase>({
  apiListWorkbenchPairings,
  apiUnpairWorkbench,
}: {
  apiListWorkbenchPairings: (ownerId: string) => Promise<WorkbenchPairing[]>;
  apiUnpairWorkbench: (ownerId: string, pairingId: string) => Promise<void>;
}) {
  return function useWorkbenchPairings(
    ownerId: string | null,
    opts: { enabled: boolean },
  ): WorkbenchPairingsController<WorkbenchPairing> {
    const enabled = opts.enabled && !!ownerId;
    const [pairings, setPairings] = useState<readonly WorkbenchPairing[]>(NONE);

    useEffect(() => {
      if (!enabled || !ownerId) return;
      let live = true;
      apiListWorkbenchPairings(ownerId)
        .then((list) => {
          if (live) setPairings(list);
        })
        .catch(() => console.warn('[workbench] pairings-list-failed'));
      return () => {
        live = false;
      };
    }, [enabled, ownerId]);

    const groups = useMemo(() => groupByToken(pairings), [pairings]);
    const forToken = useCallback((tokenId: string) => groups.get(tokenId) ?? NONE, [groups]);

    const unpair = useCallback(
      async (pairingId: string) => {
        if (!ownerId) return;
        try {
          await apiUnpairWorkbench(ownerId, pairingId);
          setPairings((list) => list.filter((p) => p.id !== pairingId));
        } catch {
          console.warn('[workbench] unpair-failed');
        }
      },
      [ownerId],
    );

    return { list: pairings, forToken, unpair };
  };
}
