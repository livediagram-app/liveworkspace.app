'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  organisationIdOf,
  sameSpace,
  type OrganisationBilling,
  type PaidTier,
  type SubscriptionSummary,
} from '@liveworkspace/subscription';
import { consentCoveredNow, subscribeConsentCover } from '@liveworkspace/ui/consent-cover';
import type { SubscriptionLoad } from '../state';
import {
  claimWelcome,
  clearArrival,
  clearLeaving,
  keepArrival,
  readLeaving,
  stripSubscribedParam,
  type Leaving,
} from './return-marker';

/** What a checkout gained: the tier, and who has it (`name` null for the person's own My Work). */
export type Welcome = { tier: PaidTier; name: string | null; organisation: boolean };

type Me = {
  personal: SubscriptionSummary;
  teams: (SubscriptionSummary & { name: string })[];
};

// The page must have been clear this long first: a dialog that closes as another opens, or a start panel that lands a
// moment after the subscription is read, is never stood over.
export const WELCOME_SETTLE_MS = 300;

const never = () => () => {};

/** The checkout this page came back from, when it can have gained something. */
function arrivalNow(): Leaving | null {
  const leaving = typeof window === 'undefined' ? null : readLeaving();
  return leaving?.kind === 'checkout' && !leaving.paid ? leaving : null;
}

/**
 * The modal that says what a checkout gained (subscription.md "Back from the checkout"): what it says, and when it
 * may show. It waits while a dialog or a start panel is up, shows once an upgrade, and stays until `close`.
 */
export function useSubscribedWelcome(
  load: SubscriptionLoad,
  readOrganisation: (id: string) => Promise<OrganisationBilling | null>,
): { welcome: Welcome | null; close: () => void } {
  // Read once as the page opens.
  const [arrival] = useState(arrivalNow);
  const [phase, setPhase] = useState<'waiting' | 'open' | 'over'>(arrival ? 'waiting' : 'over');
  useEffect(() => {
    stripSubscribedParam();
    if (arrival) keepArrival(arrival);
    else clearLeaving();
  }, [arrival]);

  const me = load.status === 'ready' ? load.me : null;
  const reader = me?.personal.owner;
  const organisationId = organisationIdOf(arrival?.owner);

  // An organisation is not in the person's own read: its billing is asked for with each one until it is paid.
  const [billing, setBilling] = useState<{ reader: string; read: OrganisationBilling } | null>(
    null,
  );
  const answered = billing && billing.reader === reader ? billing.read : null;
  const ask = phase === 'waiting' && organisationId !== null && answered?.tier !== 'pro';
  useEffect(() => {
    if (!ask || !me || !organisationId) return;
    let live = true;
    readOrganisation(organisationId).then(
      (read) => live && read && setBilling({ reader: me.personal.owner, read }),
      // Nothing is said of what can't be read; the next read asks again.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [ask, me, organisationId, readOrganisation]);

  // Undefined until it is known; null when nothing was gained.
  const gained = useMemo((): Welcome | null | undefined => {
    if (!arrival || !me) return undefined;
    if (!organisationId) return subscribedSummary(me, arrival);
    if (!answered) return undefined;
    return answered.tier === 'free'
      ? null
      : { tier: answered.tier as PaidTier, name: answered.name, organisation: true };
  }, [arrival, me, organisationId, answered]);

  // A reload finds the word only while there is something left to say: a cancelled checkout is forgotten.
  const known = gained === undefined ? null : gained ? 'gained' : 'nothing';
  useEffect(() => {
    if (!arrival || phase !== 'waiting' || !known) return;
    if (known === 'gained') keepArrival(arrival);
    else clearArrival(arrival);
  }, [arrival, phase, known]);

  const due = phase === 'waiting' && known === 'gained';
  const covered = useSyncExternalStore(
    due ? subscribeConsentCover : never,
    () => due && consentCoveredNow(),
    () => false,
  );
  useEffect(() => {
    if (!arrival || !due || covered) return;
    let timer = setTimeout(function show() {
      if (consentCoveredNow()) {
        timer = setTimeout(show, WELCOME_SETTLE_MS);
        return;
      }
      clearArrival(arrival);
      setPhase(claimWelcome(arrival.id) ? 'open' : 'over');
    }, WELCOME_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [arrival, due, covered]);

  const close = useCallback(() => setPhase('over'), []);
  return { welcome: phase === 'open' ? (gained ?? null) : null, close };
}

/**
 * What a checkout gained a person or a space: the one this browser left for a checkout of, Free then, once the service
 * says it is paid. A cancelled checkout for another space never announces My Work's.
 */
function subscribedSummary(me: Me, leaving: Leaving): Welcome | null {
  const team = me.teams.find((candidate) => sameSpace(candidate.owner, leaving.owner));
  const summary = team ?? (sameSpace(leaving.owner, me.personal.owner) ? me.personal : null);
  if (!summary || summary.tier === 'free') return null;
  return { tier: summary.tier, name: team?.name ?? null, organisation: false };
}
