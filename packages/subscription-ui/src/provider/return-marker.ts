// Coming back from the checkout or the billing portal (subscription.md "Billing"). Both are other pages, so the app
// is left and loaded again: the address it comes back to carries `?subscribed=1` after a checkout, and this browser
// remembers whose subscription it left for, so the page can say what changed once the service confirms it.
import { isPayerScope, type PayerScope } from '@liveworkspace/subscription';

export const SUBSCRIBED_PARAM = 'subscribed';
const LEAVING_KEY = 'liveworkspace:subscription:leaving';
const WELCOMED_KEY = 'liveworkspace:subscription:welcomed';

export type Leaving = {
  owner: PayerScope;
  kind: 'checkout' | 'portal';
  /** This one leaving's own, so what it gained is said once however many tabs hold it. */
  id: string;
  /** The owner was on a paid tier already (a card added to keep it): the checkout gains nothing to announce. */
  paid?: boolean;
  /** Back already, and waiting to be said. */
  arrived?: boolean;
};

function write(leaving: Leaving): void {
  try {
    sessionStorage.setItem(LEAVING_KEY, JSON.stringify(leaving));
  } catch {
    // No storage (a private window that refuses it): the page still refetches when it loads again.
  }
}

export function markLeaving(leaving: Pick<Leaving, 'owner' | 'kind' | 'paid'>): void {
  write({ ...leaving, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` });
}

/** Whose subscription this browser left for, without forgetting it. */
export function readLeaving(): Leaving | null {
  try {
    const raw = sessionStorage.getItem(LEAVING_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { owner, kind, id, paid, arrived } = parsed as Record<keyof Leaving, unknown>;
    if (!isPayerScope(owner) || (kind !== 'checkout' && kind !== 'portal')) return null;
    return {
      owner,
      kind,
      id: typeof id === 'string' ? id : '',
      ...(paid === true ? { paid } : {}),
      ...(arrived === true ? { arrived } : {}),
    };
  } catch {
    return null;
  }
}

export function clearLeaving(): void {
  try {
    sessionStorage.removeItem(LEAVING_KEY);
  } catch {
    // Nothing was kept.
  }
}

// A later leaving has the key by now: an arrival still waiting in this page lets it be.
const isStill = (arrival: Leaving): boolean => {
  const kept = readLeaving();
  return kept === null || kept.id === arrival.id;
};

/** Back from `arrival`'s checkout, its gain not said yet: a reload before it shows still finds it. */
export function keepArrival(arrival: Leaving): void {
  if (isStill(arrival)) write({ ...arrival, arrived: true });
}

/** Said, or nothing to say. */
export function clearArrival(arrival: Leaving): void {
  if (isStill(arrival)) clearLeaving();
}

/** Takes the one showing of what leaving `id` gained: false when another tab has shown it. Granted where the browser
 *  refuses storage: this page still says it once. */
export function claimWelcome(id: string): boolean {
  try {
    if (id && localStorage.getItem(WELCOMED_KEY) === id) return false;
    localStorage.setItem(WELCOMED_KEY, id);
  } catch {
    // Nothing to compare with.
  }
  return true;
}

/** The address to come back to: `base` (this page when not given), marked as a return from a checkout. */
export function returnAddress(base: string, subscribed: boolean): string {
  const url = new URL(base, window.location.href);
  if (subscribed) url.searchParams.set(SUBSCRIBED_PARAM, '1');
  else url.searchParams.delete(SUBSCRIBED_PARAM);
  return url.href;
}

/** Takes the return marker off the address bar, so a reload or a shared link does not carry it. */
export function stripSubscribedParam(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(SUBSCRIBED_PARAM)) return;
  url.searchParams.delete(SUBSCRIBED_PARAM);
  // Null, never Next's own state: Next then copies its state across and its hooks hear the new address
  // (packages/next-config history-state.test.js).
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}
