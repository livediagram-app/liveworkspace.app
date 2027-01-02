// What Enquiries has open in the editor, and what each form's answers do (docs/specs/040-publishing/enquiries.md): one
// small store, so the Tools menu, the form's settings, the Publish panel, the dashboard and an email's link open the
// same window, and the forms are read once for all of them. The window loads as it opens.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import type { EnquiryFilter, FormsAnswer, FormState } from '@livesites/api-schema/enquiries';
import { track } from '@/lib/telemetry';
import { usePublishState } from '../publish/publish-store';
import { enquiriesApi, type EnquiriesWho } from './enquiries-client';

/** `send`: with Send On open for every one the filter and form name. */
export type EnquiriesOpen = { filter?: EnquiryFilter; form?: string; send?: boolean };

type State = {
  open: EnquiriesOpen | null;
  /** The site the forms below are of. */
  siteId: string | null;
  forms: FormsAnswer | null;
  failed: boolean;
};
const EMPTY: State = { open: null, siteId: null, forms: null, failed: false };
let state = EMPTY;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
function useEnquiriesState<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(state),
    () => pick(EMPTY),
  );
}

export function openEnquiries(next: EnquiriesOpen = {}): void {
  track('UI', 'Opened', 'Enquiries');
  set({ open: next });
}
export const closeEnquiries = (): void => set({ open: null });
export const useEnquiriesOpen = (): EnquiriesOpen | null => useEnquiriesState((s) => s.open);

/** Who reads this site's enquiries: a signed-in Editor of the whole site, else null. The server asks the same. */
export function useEnquiriesWho(): EnquiriesWho | null {
  const access = useAutomationsAccess();
  const scope = access?.scope;
  const siteId = usePublishState((s) => s.siteId);
  return useMemo(
    () =>
      scope && siteId === scope.itemId
        ? { siteId, ownerId: scope.ownerId, shareCode: scope.shareCode }
        : null,
    [scope, siteId],
  );
}

let asked = 0;
/** Reads each form's state again. A failure keeps what was known. */
export async function readForms(who: EnquiriesWho, form?: string): Promise<void> {
  const mine = ++asked;
  if (state.siteId !== who.siteId) set({ siteId: who.siteId, forms: null, failed: false });
  try {
    const forms = await enquiriesApi.forms(who, form);
    if (mine === asked && state.siteId === who.siteId) set({ forms, failed: false });
  } catch {
    if (mine === asked && state.siteId === who.siteId) set({ failed: true });
  }
}

export type FormsView = {
  forms: readonly FormState[];
  ownerEmail: string | null;
  status: 'loading' | 'ready' | 'failed';
};
const NONE: readonly FormState[] = [];

/** Each form's state as something else on the page has read it; asks for nothing. */
export const useKnownForms = (siteId: string | undefined): readonly FormState[] =>
  useEnquiriesState((s) => (siteId && s.siteId === siteId ? s.forms?.forms : null) ?? NONE);

/** Each form's state, read as the first thing that shows it mounts. `form`: one the site may not have saved yet. */
export function useForms(who: EnquiriesWho | null, form?: string): FormsView {
  const held = useEnquiriesState((s) => (who && s.siteId === who.siteId ? s.forms : null));
  const failed = useEnquiriesState((s) => s.failed);
  useEffect(() => {
    if (!who) return;
    const known = state.siteId === who.siteId ? state.forms : null;
    // A form added since the last read is asked for by name, which gives it its rule.
    if (known && (!form || known.forms.some((f) => f.section === form))) return;
    void readForms(who, form);
  }, [who, form]);
  return useMemo(
    () => ({
      forms: held?.forms ?? NONE,
      ownerEmail: held?.ownerEmail ?? null,
      status: held ? 'ready' : failed ? 'failed' : 'loading',
    }),
    [held, failed],
  );
}

export function resetEnquiriesForTest(): void {
  state = EMPTY;
}
