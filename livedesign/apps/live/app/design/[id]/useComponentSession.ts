// The edit session's live half (docs/specs/009-elements/components.md "Editing the main: the edit session"): while
// this person has a session open on the tab, each change to its members is derived back into the main, which the
// library saves after a pause and the worker sends to every instance's viewers. Only the session's own person derives,
// so two editors never write one main from one session, and only on the screen that opened it (`owned`): a peer's
// copy of the session, the person's other device included, takes the start and Done one element at a time and would
// derive a main from a half-arrived session. A session seen anywhere else (after a reload, say) is derived once, on
// Done (useComponentActions finishEdit).
import { useEffect, useMemo } from 'react';
import {
  activeComponentSessions,
  deriveComponentFromSession,
  diffComponent,
  sessionChangeOnto,
  type DesignComponent,
  type Element,
} from '@livedesign/design';
import type { ComponentLibraryState } from './useComponentLibrary';

/** The sessions this screen opened, by instance id: the only ones it derives live. */
export type OwnedComponentSessions = { readonly current: Set<string> };

// What each session this screen derives last derived, by instance id: the base its next change is measured from, so
// only the session's own change is laid over the main as it now is (sessionChangeOnto).
const derivedBases = new Map<string, DesignComponent>();

/** Derive a session's main and save only its change since the last derive; the main as saved, or as it was when the
 *  session changed nothing. `end` forgets the base (Done). */
export function saveSessionDerive(
  elements: readonly Element[],
  instanceId: string,
  main: DesignComponent,
  changeComponent: (next: DesignComponent) => void,
  now: number,
  end = false,
): DesignComponent {
  const derived = deriveComponentFromSession([...elements], instanceId, main, now);
  const since = derivedBases.get(instanceId) ?? main;
  if (end) derivedBases.delete(instanceId);
  else if (derived) derivedBases.set(instanceId, derived);
  const next = derived ? sessionChangeOnto(main, since, derived, now) : null;
  if (!next || !diffComponent(main, next)) return main;
  changeComponent(next);
  return next;
}

export function useComponentSession(opts: {
  canEdit: boolean;
  selfId: string;
  elements: readonly Element[];
  library: Pick<ComponentLibraryState, 'lookup' | 'changeComponent'>;
  owned: OwnedComponentSessions;
}): { sessionInstanceId: string | null } {
  const { canEdit, selfId, elements, library, owned } = opts;
  const mine = useMemo(
    () => activeComponentSessions(elements).find((s) => s.componentEditBy === selfId) ?? null,
    [elements, selfId],
  );
  const { lookup, changeComponent } = library;
  useEffect(() => {
    if (!canEdit || !mine || !owned.current.has(mine.id)) return;
    const main = lookup(mine.componentId);
    if (!main) return;
    saveSessionDerive(elements, mine.id, main, changeComponent, Date.now());
  }, [canEdit, mine, elements, lookup, changeComponent, owned]);
  return { sessionInstanceId: mine?.id ?? null };
}
