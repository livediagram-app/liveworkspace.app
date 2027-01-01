'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import {
  createSubscriptionBrowserClient,
  isOwnerScope,
  sameSpace,
  type LimitKey,
  type OwnerScope,
  type PayerScope,
  type PaidTier,
  type PriceList,
  type SubscriptionSummary,
  type TeamSubscription,
} from '@liveworkspace/subscription';
import {
  OWNER_ERROR,
  OWNER_SIGNED_OUT,
  SUBSCRIPTION_ERROR,
  SUBSCRIPTION_LOADING,
  SUBSCRIPTION_SIGNED_OUT,
  type OwnerViewLoad,
  type SubscriptionLoad,
} from '../state';
import {
  organisationHrefOn,
  pricingHrefOn,
  SUBSCRIPTION_STALE_MS,
  type SubscriptionHost,
  type UpgradeTarget,
} from './context';
import type { SubscriptionProviderProps } from './SubscriptionProvider';
import {
  arrivedSubscribed,
  clearLeaving,
  markLeaving,
  readLeaving,
  returnAddress,
  stripSubscribedParam,
  type Leaving,
} from './return-marker';
import { SubscribedNotice } from './SubscribedNotice';

// The dialogs are their own chunks, fetched the first time one opens: a page that only shows a badge or a meter
// carries none of the comparison. Once a dialog's code is in (an earlier open, or `loadUpgradeDialogs`), a press
// draws it in the press's own commit, as a static import would (lazyPanel), with no suspended render in between
// for React to hold back or for a busy page to starve.
const UpgradeDialog = lazyPanel('upgrade-dialog', () =>
  import('../upgrade/UpgradeDialog').then((m) => m.UpgradeDialog),
);
const AskAdminDialog = lazyPanel('ask-admin-dialog', () =>
  import('../upgrade/AskAdminDialog').then((m) => m.AskAdminDialog),
);

/** Fetches the dialogs' code ahead of the press. Never rejects. */
export async function loadUpgradeDialogs(): Promise<void> {
  await Promise.all([UpgradeDialog.preload(), AskAdminDialog.preload()]);
}

/** The dialogs the provider's shell holds open, and how they close. */
export type DriverDialogs = {
  upgrade: UpgradeTarget | null;
  askAdmin: UpgradeTarget | null;
  openUpgrade: (target?: UpgradeTarget) => void;
  openAskAdmin: (target?: UpgradeTarget) => void;
  closeUpgrade: () => void;
  closeAskAdmin: () => void;
};

/**
 * The working half of the SubscriptionProvider (SubscriptionProvider.tsx is the light half every page carries): it
 * reads the person's subscription, the owners the page asks about and the prices, follows the return from the
 * checkout and the portal, and draws the dialogs and the "You're on Pro" notice. Its own chunk, fetched once the page
 * is interactive, never with it. It hands the host it works out to the shell, which shares it.
 */
export function SubscriptionDriver({
  getToken,
  origin = '',
  account = 'in',
  signInHref,
  returnTo,
  navigate,
  fetch: fetcher,
  dialogs,
  onHost,
}: Omit<SubscriptionProviderProps, 'children'> & {
  dialogs: DriverDialogs;
  onHost: (host: SubscriptionHost | null) => void;
}) {
  // The newest of each, read when a request goes out, so a host that hands a new function each render asks nothing
  // again.
  const latestProps = useRef({ getToken, returnTo, navigate, account });
  useEffect(() => {
    latestProps.current = { getToken, returnTo, navigate, account };
  });

  const client = useMemo(
    () =>
      createSubscriptionBrowserClient({
        origin,
        getToken: () => latestProps.current.getToken(),
        ...(fetcher ? { fetch: fetcher } : {}),
      }),
    [origin, fetcher],
  );

  // ---- The person's own subscription -----------------------------------------------------------------------------
  const [fetched, setFetched] = useState<SubscriptionLoad>(SUBSCRIPTION_LOADING);
  // Bumped by each read and on unmount: an answer applies only while its read is still the newest.
  const newest = useRef(0);
  const readAt = useRef(0);
  // Whose answers the page holds, as their own scope: the token is the browser's, so signing in as someone else in
  // another tab changes it under an open page. Everything else read for the last person goes with them (`forget`).
  const person = useRef<OwnerScope | null>(null);
  const reads = useRef(0);
  const changedPerson = useRef<() => void>(() => {});
  const read = useCallback(async () => {
    const mine = ++newest.current;
    readAt.current = Date.now();
    try {
      const me = await client.me();
      if (mine !== newest.current) return;
      if (me) {
        const before = person.current;
        person.current = me.personal.owner;
        if (before && !sameSpace(before, me.personal.owner)) changedPerson.current();
      }
      setFetched(me ? { status: 'ready', me } : SUBSCRIPTION_SIGNED_OUT);
    } catch {
      // What was last read stays on screen: a failed refresh never blanks a page that had its answer.
      if (mine === newest.current)
        setFetched((current) => (current.status === 'ready' ? current : SUBSCRIPTION_ERROR));
    }
  }, [client]);

  useEffect(() => {
    if (account !== 'in') return;
    void read();
    return () => {
      newest.current += 1;
    };
  }, [account, read]);

  // ---- Teams an organisation's admin entered (subscription.md "A team an organisation's admin enters") ------------
  // Not in their token, so not in `/me`: each is read once on entering and shown among their teams, so its page,
  // Trash and usage read its plan as any team's.
  const [entered, setEntered] = useState<Readonly<Record<string, TeamSubscription>>>({});
  const asking = useRef(new Set<string>());
  const readTeam = useCallback(
    async (teamId: string) => {
      const mine = reads.current;
      const team = await client.team(teamId);
      if (team && mine === reads.current) setEntered((current) => ({ ...current, [teamId]: team }));
    },
    [client],
  );
  const enterTeam = useCallback(
    (teamId: string) => {
      if (asking.current.has(teamId)) return;
      asking.current.add(teamId);
      // Not theirs after all, or the service is out of reach: no plan shows, as before; entering again asks again.
      readTeam(teamId).catch(() => asking.current.delete(teamId));
    },
    [readTeam],
  );
  const withEntered = useMemo((): SubscriptionLoad => {
    const extra = Object.values(entered);
    if (fetched.status !== 'ready' || extra.length === 0) return fetched;
    const listed = new Set(fetched.me.teams.map((team) => team.teamId));
    const more = extra.filter((team) => !listed.has(team.teamId));
    return more.length === 0
      ? fetched
      : { status: 'ready', me: { ...fetched.me, teams: [...fetched.me.teams, ...more] } };
  }, [fetched, entered]);

  const load: SubscriptionLoad =
    account === 'out'
      ? SUBSCRIPTION_SIGNED_OUT
      : account === 'checking'
        ? SUBSCRIPTION_LOADING
        : withEntered;

  // ---- The owners of the items the page has open -----------------------------------------------------------------
  const [ownerViews, setOwnerViews] = useState<Record<string, OwnerViewLoad>>({});
  const asked = useRef(new Set<OwnerScope>());
  const readOwner = useCallback(
    async (owner: OwnerScope) => {
      const mine = reads.current;
      try {
        const view = await client.ownerView(owner);
        if (mine !== reads.current) return;
        setOwnerViews((current) => ({
          ...current,
          [owner]: view ? { status: 'ready', view } : OWNER_SIGNED_OUT,
        }));
      } catch {
        if (mine !== reads.current) return;
        setOwnerViews((current) =>
          current[owner]?.status === 'ready' ? current : { ...current, [owner]: OWNER_ERROR },
        );
      }
    },
    [client],
  );
  const askOwnerView = useCallback(
    (owner: OwnerScope) => {
      if (latestProps.current.account !== 'in' || asked.current.has(owner)) return;
      asked.current.add(owner);
      void readOwner(owner);
    },
    [readOwner],
  );

  // Another person: what was read for the last one goes, and what the page still shows is asked again for this one. An
  // answer to the last person's question that is still on its way is dropped.
  const forget = useCallback(() => {
    reads.current += 1;
    setEntered({});
    setOwnerViews({});
  }, []);
  const askAgain = useCallback(() => {
    for (const owner of asked.current) void readOwner(owner);
    for (const teamId of asking.current) readTeam(teamId).catch(() => {});
  }, [readOwner, readTeam]);
  changedPerson.current = () => {
    forget();
    askAgain();
  };
  // Signed out in place, then in again: nothing of the last person's is drawn while the next one's read is on its way.
  const signedOut = useRef(false);
  useEffect(() => {
    if (account === 'out') {
      signedOut.current = true;
      person.current = null;
      setFetched(SUBSCRIPTION_LOADING);
      forget();
    } else if (account === 'in' && signedOut.current) {
      signedOut.current = false;
      askAgain();
    }
  }, [account, forget, askAgain]);

  // One refresh at a time (each is a `/me` and a request per asked owner and entered team). The read on its way may have left before
  // what an asker just did (a credit spent, a checkout come back), so whoever asks meanwhile shares one more read
  // after it: a focus that wakes several askers costs two reads however many they are, and nobody is told old news.
  const refreshing = useRef<Promise<void> | null>(null);
  const following = useRef<Promise<void> | null>(null);
  const refresh = useCallback((): Promise<void> => {
    if (latestProps.current.account !== 'in') return Promise.resolve();
    if (refreshing.current) {
      following.current ??= refreshing.current.then(() => {
        following.current = null;
        return refreshRef.current();
      });
      return following.current;
    }
    refreshing.current = Promise.all([
      read(),
      ...[...asked.current].map((owner) => readOwner(owner)),
      // A read that fails leaves the team as it was last read, as the person's own is left.
      ...[...asking.current].map((teamId) => readTeam(teamId).catch(() => {})),
    ]).then(() => {
      refreshing.current = null;
    });
    return refreshing.current;
  }, [read, readOwner, readTeam]);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  // ---- Prices, for a visitor the service has not answered for ----------------------------------------------------
  const [askedPrices, setAskedPrices] = useState<PriceList | null>(null);
  const pricesAsked = useRef(false);
  const askPrices = useCallback(() => {
    if (pricesAsked.current) return;
    pricesAsked.current = true;
    client.prices().then(
      (answer) => setAskedPrices(answer.prices),
      () => {
        // Asked again the next time something wants them.
        pricesAsked.current = false;
      },
    );
  }, [client]);
  const prices = load.status === 'ready' ? load.me.prices : askedPrices;

  // ---- Coming back from the checkout or the portal ---------------------------------------------------------------
  // Read once as the page opens: whether the address says a checkout sent the person back, and for whom.
  const [arrival] = useState(() => ({
    subscribed: arrivedSubscribed(),
    leaving: typeof window === 'undefined' ? null : readLeaving(),
  }));
  const [welcomeSeen, setWelcomeSeen] = useState(false);
  // One function for the notice's life: a new one each render would start its timer again, and it would never leave.
  const dismissWelcome = useCallback(() => setWelcomeSeen(true), []);
  useEffect(() => {
    stripSubscribedParam();
    clearLeaving();
  }, []);

  // The same tab, shown again without a reload (the browser's back from the checkout, a portal opened in another
  // tab): read again if the person left for one of them, or what the page holds has gone stale.
  useEffect(() => {
    if (account !== 'in') return;
    const back = () => {
      if (document.visibilityState === 'hidden') return;
      const left = readLeaving();
      if (left) clearLeaving();
      if (left || Date.now() - readAt.current > SUBSCRIPTION_STALE_MS) void refresh();
    };
    window.addEventListener('focus', back);
    window.addEventListener('pageshow', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      window.removeEventListener('pageshow', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, [account, refresh]);

  const leave = useCallback(
    (url: string) => {
      const absolute = new URL(url, origin || window.location.origin).href;
      const go = latestProps.current.navigate ?? ((to: string) => window.location.assign(to));
      go(absolute);
    },
    [origin],
  );
  // Off to the checkout or the portal for `owner`. Only the checkout's way back says so in the address.
  const leaveFor = useCallback(
    async (kind: Leaving['kind'], owner: PayerScope) => {
      const { url } = await client[kind](
        owner,
        returnAddress(
          latestProps.current.returnTo?.() ?? window.location.href,
          kind === 'checkout',
        ),
      );
      // An organisation's way back is its own page's: the person's and a team's read follows it as a team's would.
      if (isOwnerScope(owner)) markLeaving({ owner, kind });
      leave(url);
    },
    [client, leave],
  );
  const checkout = useCallback((owner: PayerScope) => leaveFor('checkout', owner), [leaveFor]);
  const portal = useCallback((owner: PayerScope) => leaveFor('portal', owner), [leaveFor]);
  const cancel = useCallback(
    async (owner: PayerScope) => {
      await client.cancel(owner);
      await refresh();
    },
    [client, refresh],
  );
  const organisations = useMemo(
    () => ({
      organisation: client.organisation,
      organisationCoverage: client.organisationCoverage,
      organisationMerge: client.organisationMerge,
    }),
    [client],
  );

  // What a write changed of the person's own read, kept on screen without reading it all again.
  const patchOwner = useCallback(
    (owner: OwnerScope, change: <T extends SubscriptionSummary>(summary: T) => T) => {
      setEntered((current) => {
        const team = Object.values(current).find((held) => sameSpace(held.owner, owner));
        return team ? { ...current, [team.teamId]: change(team) } : current;
      });
      setFetched((current) => {
        if (current.status !== 'ready') return current;
        const { me } = current;
        return {
          status: 'ready',
          me: {
            ...me,
            personal: sameSpace(me.personal.owner, owner) ? change(me.personal) : me.personal,
            teams: me.teams.map((team) => (sameSpace(team.owner, owner) ? change(team) : team)),
          },
        };
      });
    },
    [],
  );
  const askTeam = useCallback(
    async (owner: OwnerScope, limit: LimitKey | null, note: string | null) => {
      const answer = await client.askTeam(owner, limit, note);
      patchOwner(owner, (team) => ({ ...team, askedAt: answer.askedAt }));
      return answer;
    },
    [client, patchOwner],
  );
  const dismissEnded = useCallback(
    (owner: OwnerScope) => {
      patchOwner(owner, (summary) => {
        const next = { ...summary };
        delete next.endedAt;
        return next;
      });
      // Gone here at once; another browser hears it from the service. A failed word comes back on the next read.
      client.dismissEnded(owner).catch(() => {});
    },
    [client, patchOwner],
  );

  const { upgrade, askAdmin, openUpgrade, openAskAdmin, closeUpgrade, closeAskAdmin } = dialogs;

  const host = useMemo<SubscriptionHost>(
    () => ({
      account,
      load,
      refresh,
      ownerViews,
      askOwnerView,
      prices,
      askPrices,
      openUpgrade,
      openAskAdmin,
      checkout,
      portal,
      cancel,
      askTeam,
      dismissEnded,
      organisations,
      enterTeam,
      pricingHref: pricingHrefOn(origin),
      organisationHref: (id) => organisationHrefOn(origin, id),
      signInHref: signInHref ?? null,
    }),
    [
      account,
      load,
      refresh,
      ownerViews,
      askOwnerView,
      prices,
      askPrices,
      openUpgrade,
      openAskAdmin,
      checkout,
      portal,
      askTeam,
      dismissEnded,
      organisations,
      enterTeam,
      origin,
      signInHref,
    ],
  );

  const welcomed =
    arrival.subscribed && !welcomeSeen && load.status === 'ready'
      ? subscribedSummary(load.me, arrival.leaving)
      : null;

  // The shell shares what this works out; when this goes, so does its host.
  useEffect(() => {
    onHost(host);
  }, [host, onHost]);
  useEffect(() => () => onHost(null), [onHost]);

  return (
    <>
      {upgrade ? <UpgradeDialog target={upgrade} onClose={closeUpgrade} /> : null}
      {askAdmin ? <AskAdminDialog target={askAdmin} onClose={closeAskAdmin} /> : null}
      {welcomed ? (
        <SubscribedNotice
          tier={welcomed.tier}
          spaceName={welcomed.name}
          pricingHref={host.pricingHref}
          onDismiss={dismissWelcome}
        />
      ) : null}
    </>
  );
}

/**
 * What a checkout gained, to announce: the subscription of the owner this browser left for a checkout of, once the
 * service says it is paid. A checkout only starts for an owner that is Free (the service refuses any other), so that
 * owner paid now is something gained since leaving. Nothing when the browser kept no word of leaving (storage
 * refused, an address with the marker opened cold) or left for the portal: what was gained cannot be known, and a
 * cancelled checkout for another space must never announce My Work's.
 */
export function subscribedSummary(
  me: { personal: SubscriptionSummary; teams: (SubscriptionSummary & { name: string })[] },
  leaving: Leaving | null,
): { tier: PaidTier; name: string | null } | null {
  if (leaving?.kind !== 'checkout') return null;
  const team = me.teams.find((candidate) => sameSpace(candidate.owner, leaving.owner));
  const summary = team ?? (sameSpace(leaving.owner, me.personal.owner) ? me.personal : null);
  if (!summary || summary.tier === 'free') return null;
  return { tier: summary.tier, name: team?.name ?? null };
}
