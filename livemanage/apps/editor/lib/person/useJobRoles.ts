import { useEffect, useState } from 'react';
import { listKept } from '@/lib/offline/kept';
import type { Suggestion } from './suggest';

export type RoleSuggestion = Suggestion & { used?: true };
type Listed = { all: readonly RoleSuggestion[]; common: readonly RoleSuggestion[] };

const NONE: Listed = { all: [], common: [] };
let listed: Listed | null = null;

/** The list, fetched once a page has the field. */
async function loadRoles(): Promise<Listed> {
  if (listed) return listed;
  const { JOB_ROLES, COMMON_ROLES } = await import('@livemanage/templates/roles');
  const all = JOB_ROLES.map(({ name, words }) => ({ key: name, name, words }));
  const common = COMMON_ROLES.flatMap((name) => all.find((role) => role.name === name) ?? []);
  return (listed = { all, common });
}

/** The roles `accountId` has given people kept in this browser, A to Z. Nobody is asked for them, and another account's people
 *  here are left out. */
export function rolesUsed(
  kept: readonly {
    person: { head: { ownerId: string; details: { title: string } } };
  }[],
  accountId: string | null,
): RoleSuggestion[] {
  const roles = kept
    // No owner is somebody made here while signed out.
    .filter(({ person: { head } }) => !head.ownerId || head.ownerId === accountId)
    .map(({ person: { head } }) => head.details.title.trim())
    .filter(Boolean);
  return [...new Set(roles)]
    .toSorted((a, b) => a.localeCompare(b))
    .map((name) => ({ key: `used ${name}`, name, used: true }));
}

/** What Job Role suggests: the person's own roles, then the list. Either may be empty, when the field is plain typing. */
export function useJobRoles(
  accountId: string | null,
): Listed & { used: readonly RoleSuggestion[] } {
  const [roles, setRoles] = useState<Listed>(listed ?? NONE);
  const [used, setUsed] = useState<{ by: string | null; roles: readonly RoleSuggestion[] }>();
  useEffect(() => {
    let live = true;
    void loadRoles().then(
      (read) => live && setRoles(read),
      () => undefined,
    );
    void listKept().then(
      (kept) => live && setUsed({ by: accountId, roles: rolesUsed(kept, accountId) }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [accountId]);
  return { ...roles, used: used && used.by === accountId ? used.roles : [] };
}
