'use client';

// One person's page: who is asking, whose file, and what to say when it can't be shown.
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';
import { ArchivedCard } from '@liveworkspace/workbench/components/chrome/ArchivedCard';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { NotFound } from '@liveworkspace/workbench/components/chrome/NotFound';
import { OfflineBanner } from '@liveworkspace/workbench/components/chrome/OfflineBanner';
import {
  TrashedCard,
  type TrashedFile,
} from '@liveworkspace/workbench/components/chrome/TrashedCard';
import { SharePasswordGate } from '@liveworkspace/workbench/components/dialogs/SharePasswordGate';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { notFoundReason } from '@liveworkspace/workbench/lib/not-found-reason';
import { Button, Spinner } from '@liveworkspace/ui';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { PersonAutomations } from '@/components/automations/PersonAutomations';
import { NewVersionPrompt } from '@/components/chrome/NewVersionPrompt';
import { ConversionHandoff } from '@/components/dialogs/ConversionHandoff';
import {
  PersonProvider,
  recordOver,
  VIEWS,
  type Held,
  type Over,
  type PersonPage,
  type View,
} from '@/components/person/context';
import { FilesView } from '@/components/person/FilesView';
import { ActionsView } from '@/components/person/ActionsView';
import { JourneysView } from '@/components/person/JourneysView';
import { PerformanceView } from '@/components/person/PerformanceView';
import { TimelineView } from '@/components/person/TimelineView';
import { YearView } from '@/components/person/YearView';
import { Overlays } from '@/components/shell/Overlays';
import { PersonShell } from '@/components/shell/PersonShell';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useGuestReady } from '@/hooks/persistence/useGuestReady';
import { useToast } from '@/hooks/ui/useToast';
import { apiTeamMembers, type TeamMember } from '@/lib/api/team-people';
import { today } from '@/lib/person/dates';
import { isKeptHere, onKept } from '@/lib/offline/kept';
import { readCachedSharePassword, writeCachedSharePassword } from '@/lib/api/core';
import { openLink, type AskAs } from '@/lib/person/client';
import { refusalWords, usePerson } from '@/lib/person/usePerson';
import { useSendActions } from '@/lib/person/useSendActions';
import { track } from '@/lib/telemetry';

const SHOWN = {
  timeline: TimelineView,
  year: YearView,
  files: FilesView,
  actions: ActionsView,
  journeys: JourneysView,
  performance: PerformanceView,
};
const VIEW_EVENTS = {
  timeline: 'Timeline',
  year: 'Year',
  files: 'Files',
  actions: 'Actions',
  journeys: 'Journeys',
  performance: 'Performance',
} as const;

function subscribeHash(note: () => void) {
  window.addEventListener('hashchange', note);
  window.addEventListener('popstate', note);
  return () => {
    window.removeEventListener('hashchange', note);
    window.removeEventListener('popstate', note);
  };
}
const useAddress = () =>
  useSyncExternalStore(
    subscribeHash,
    () => window.location.href,
    () => '',
  );

const Waiting = () => (
  <div
    role="status"
    className="flex h-dvh items-center justify-center bg-page"
    aria-busy="true"
    aria-label="Opening"
  >
    <Spinner />
  </div>
);

export default function Page() {
  const address = useAddress();
  const { accountUserId, accountDisplayName, authLoaded } = useAccountBootstrap();
  if (!address) return <Waiting />;
  const url = new URL(address);
  const [, noun, id] = url.pathname.split('/');
  if (noun !== 'person' || !id) return <Gone reason="page" />;
  if (!authLoaded) return <Waiting />;
  const who = accountUserId ? { id: accountUserId, name: accountDisplayName ?? '' } : null;
  const code = url.searchParams.get('s');
  if (id === 'shared') return who && code ? <Link who={who} code={code} /> : <SignIn />;
  return <Asked key={id} id={decodeURIComponent(id)} who={who} code={code} />;
}

/** Opening someone needs an account, unless they are kept in this browser. */
function SignIn() {
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    window.location.replace(authHrefWithReturn('/sign-in/', `${pathname}${search}${hash}`));
  }, []);
  return <Waiting />;
}

const toExplorer = () => window.location.assign(explorerHref(''));

const Gone = ({ reason, id }: { reason: ReturnType<typeof notFoundReason>; id?: string }) => (
  <NotFound
    noun="person"
    reason={reason}
    onCreateNew={() => window.location.assign('/new')}
    onOpenExplorer={toExplorer}
    {...(id ? { requestAccess: { itemId: id } } : {})}
  />
);

/** A share link: finds whose it is, then goes to them. */
function Link({ who, code }: { who: AskAs['who']; code: string }) {
  const [refused, setRefused] = useState<'password' | 'wrong' | 'dead' | null>(null);
  const { id, name } = who;
  const ask = useCallback(
    async (password: string | null) => {
      const answer = await openLink({ who: { id, name }, shareCode: code, password });
      if (answer.ok) {
        if (password) writeCachedSharePassword(code, password);
        window.location.replace(
          `/person/${encodeURIComponent(answer.body.id)}?s=${encodeURIComponent(code)}`,
        );
        return;
      }
      const asks = String(answer.body.error).startsWith('password');
      if (asks && password) writeCachedSharePassword(code, null);
      setRefused(asks ? (password ? 'wrong' : 'password') : 'dead');
    },
    [id, name, code],
  );
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- what is shown waits on the server's answer
    void ask(readCachedSharePassword(code)).catch(() => setRefused('dead'));
  }, [ask, code]);
  if (refused === null) return <Waiting />;
  if (refused === 'dead') return <Gone reason="dead-link" />;
  return (
    <SharePasswordGate
      noun="person"
      invalid={refused === 'wrong'}
      ownerName={null}
      onSubmit={(password) => void ask(password)}
    />
  );
}

/** Someone in the Trash, to bring back where this account may. */
function Trashed({ id, mine }: { id: string; mine: boolean }) {
  const [row, setRow] = useState<TrashedFile | null>(null);
  useEffect(() => {
    if (!mine) return;
    let live = true;
    indexClient
      .getItem(id)
      .then(({ item }) => {
        if (!live || item.trashedAt === null || item.access !== 'edit') return;
        setRow({
          trashedAt: item.trashedAt,
          reason: item.trashReason,
          purgeAt: item.purgeAt ?? null,
        });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id, mine]);
  return (
    <TrashedCard
      noun="person"
      restorable={row}
      onRestore={async () => {
        await indexClient.restoreItem(id);
        track('Trash', 'Restored', 'Personal');
        window.location.reload();
      }}
    />
  );
}

function Asked({ id, who, code }: { id: string; who: AskAs['who'] | null; code: string | null }) {
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => {
    const ask = () => void isKeptHere(id).then(setKept, () => setKept(false));
    ask();
    // Moved in another tab of this browser: their page is where they are now.
    return onKept((moved) => {
      if (moved === id) ask();
    });
  }, [id]);
  const guestReady = useGuestReady(!who && kept === true);
  if (kept === null || !guestReady) return <Waiting />;
  if (!who && !kept) return <SignIn />;
  return <Open id={id} who={who ?? { id: '', name: '' }} code={code} kept={kept} />;
}

function SendActions() {
  useSendActions();
  return null;
}

/** Null while they are being read. */
function useMembers(ownerId: string, teamId: string | null): readonly TeamMember[] | null {
  const [members, setMembers] = useState<{ teamId: string; list: readonly TeamMember[] } | null>(
    null,
  );
  useEffect(() => {
    if (!teamId || !ownerId) return;
    let live = true;
    void apiTeamMembers(ownerId, teamId)
      .then((list) => list.filter((m) => m.userId))
      .catch(() => NOBODY)
      .then((list) => live && setMembers({ teamId, list }));
    return () => {
      live = false;
    };
  }, [ownerId, teamId]);
  if (!teamId || !ownerId) return NOBODY;
  return members?.teamId === teamId ? members.list : null;
}
const NOBODY: readonly TeamMember[] = [];

/** The view, and the record a link names, both in the address so they survive a reload and a shared link. */
function useView() {
  const at = new URLSearchParams(new URL(useAddress() || 'http://x').hash.slice(1));
  const named = at.get('v') as View | null;
  const view = named && VIEWS.includes(named) ? named : 'timeline';
  const setView = (next: View) => {
    if (next === view) return;
    track('Person', 'Opened', VIEW_EVENTS[next]);
    const { pathname, search } = window.location;
    window.history.pushState(
      null,
      '',
      `${pathname}${search}${next === 'timeline' ? '' : `#v=${next}`}`,
    );
    window.dispatchEvent(new PopStateEvent('popstate'));
    document.getElementById('person')?.scrollTo({ top: 0 });
  };
  return { view, setView, recordId: at.get('r') };
}

/** The Journeys tab, at one of them. */
function showJourney(id: string, how: 'push' | 'replace') {
  const { pathname, search } = window.location;
  const url = `${pathname}${search}#v=journeys&r=${encodeURIComponent(id)}`;
  if (how === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
  document.getElementById('person')?.scrollTo({ top: 0 });
}

/** The record a link opened leaves the address as it closes, so the same link opens it again. */
function dropRecord() {
  const { pathname, search, hash } = window.location;
  const at = new URLSearchParams(hash.slice(1));
  if (!at.has('r') || at.get('v') === 'journeys') return;
  at.delete('r');
  window.history.replaceState(null, '', `${pathname}${search}${at.size ? `#${at}` : ''}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function Open({
  id,
  who,
  code,
  kept,
}: {
  id: string;
  who: AskAs['who'];
  code: string | null;
  kept: boolean;
}) {
  const toast = useToast();
  const [password] = useState(() => (code ? readCachedSharePassword(code) : null));
  const as = useMemo<AskAs>(
    () => ({ who: { id: who.id, name: who.name }, shareCode: code, password }),
    [who.id, who.name, code, password],
  );
  const { state, act, reload } = usePerson(id, as);
  const { view, setView, recordId } = useView();
  const [over, setOver] = useState<Over | null>(null);
  const open = useCallback((next: Over | null) => {
    if (next === null) dropRecord();
    if (next?.kind !== 'journey') return setOver(next);
    setOver(null);
    showJourney(next.id, 'push');
  }, []);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const held = useRef<Held | null>(null);
  const holdPage = useCallback((next: Held | null) => {
    held.current = next;
  }, []);
  /** Turns the page once whatever is written on it is safe. */
  const leaving = (turn: () => void) => {
    const { current } = held;
    if (!current?.unsaved) return turn();
    void current.mayLeave().then((may) => may && turn());
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (held.current?.unsaved) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  const person = state.status === 'ready' ? state.person : null;
  const members = useMembers(who.id, useSharedSpace(person?.teamId));
  const name = person?.name;
  useEffect(() => {
    // Someone who can no longer be opened isn't named by the tab either.
    document.title = name ? `${name} | livemanage` : 'livemanage';
  }, [name]);
  // A link to a record opens it once, when the file it is in has been read.
  const [linked, setLinked] = useState<string | null>(null);
  const row =
    recordId && recordId !== linked ? person?.records.find((r) => r.id === recordId) : null;
  if (row && recordId) {
    setLinked(recordId);
    if (row.record.kind !== 'journey') setOver(recordOver(row.id, row.record));
  }
  // A link names a journey as it does any record, and the page turns to its tab.
  const turnTo = row?.record.kind === 'journey' && view !== 'journeys' ? row.id : null;
  const [turned, setTurned] = useState<string | null>(null);
  if (turnTo && turnTo !== turned) setTurned(turnTo);
  if (!recordId && (linked || turned)) {
    setLinked(null);
    setTurned(null);
  }
  useEffect(() => {
    if (turned) showJourney(turned, 'replace');
  }, [turned]);
  const change = useCallback(
    async <T,>(...ask: Parameters<typeof act>) => {
      const answer = await act<T>(...ask);
      if (answer.ok) return answer;
      toast.error(refusalWords(answer));
      return null;
    },
    [act, toast],
  );

  switch (state.status) {
    case 'loading':
      return <Waiting />;
    case 'trashed':
      return <Trashed id={id} mine={!code} />;
    case 'archived':
      return (
        <ArchivedCard
          noun="person"
          file={{ app: 'livemanage', id, here: kept, framed: false }}
          onOpenExplorer={toExplorer}
        />
      );
    case 'password':
      return (
        <SharePasswordGate
          noun="person"
          invalid={!!password}
          ownerName={null}
          onSubmit={(typed) => {
            if (code) writeCachedSharePassword(code, typed);
            window.location.reload();
          }}
        />
      );
    case 'missing':
      return (
        <Gone
          id={id}
          reason={notFoundReason({
            page: false,
            accessEnded: false,
            shareLink: !!code,
            signedOut: false,
          })}
        />
      );
    case 'failed':
      return (
        <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-page p-6 text-center">
          <h1 className="text-xl font-semibold text-ink">This Person Didn’t Load</h1>
          <p className="max-w-sm text-body">
            Nothing is lost. Check your connection and try again.
          </p>
          <Button onClick={() => void reload()}>Try Again</Button>
        </div>
      );
    case 'ready': {
      const value: PersonPage = {
        person: state.person,
        as,
        offline: kept,
        today: today(),
        view,
        setView: (next) => leaving(() => setView(next)),
        reviewId,
        openReview: (next) =>
          leaving(() => {
            setReviewId(next);
            setView('performance');
          }),
        journeyId: recordId,
        over,
        open,
        members: members ?? NOBODY,
        membersRead: members !== null,
        holdPage,
        act,
        change,
      };
      const Shown = SHOWN[view];
      return (
        <PersonProvider value={value}>
          <div data-person-colour={state.person.details.style.colour} className="contents">
            <PersonAutomations>
              <PersonShell>
                <Shown />
              </PersonShell>
              <Overlays />
              <SendActions />
            </PersonAutomations>
          </div>
          <OfflineBanner readOnly={state.person.level === 'view'} />
          <ConversionHandoff />
          <NewVersionPrompt hasUnsavedChanges={() => over !== null || !!held.current?.unsaved} />
        </PersonProvider>
      );
    }
  }
}
