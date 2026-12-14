// Which of the person's spaces the popup and new tab show (extension.md "Toolbar popup"): everything (null), their own
// My Space, or one team. The index reads `personal` as My Space.
export const MY_SPACE = 'personal';

export type Scope = string | null;

/** Whether an item belongs in the scope: anything for everything, a personal item for My Space, else its team's. */
export function inScope(item: { teamId: string | null }, scope: Scope): boolean {
  if (!scope) return true;
  return scope === MY_SPACE ? item.teamId === null : item.teamId === scope;
}

/** The scope's name, or null for everything. */
export function scopeName(scope: Scope, teams: readonly { id: string; name: string }[]) {
  if (!scope) return null;
  if (scope === MY_SPACE) return 'My Space';
  return teams.find((t) => t.id === scope)?.name ?? null;
}

/** The team a new item goes in: My Space and everything make a personal one. */
export const teamForNew = (scope: Scope): string | null => (scope === MY_SPACE ? null : scope);
