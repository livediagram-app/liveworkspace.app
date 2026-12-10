'use client';

// A public roadmap's page (docs/specs/026-plan/public-roadmap.md "What a visitor sees"): the board tab's look, the
// header (title, Intro, counts, Your Ideas, Suggest an Idea), the toolbar, the columns as a board or a list, and the
// three dialogs: the idea view, Suggest an Idea and Your Ideas. Loading, not available, error, busy and the roadmap are
// its states. What the visitor looks at (search, sort, filters, view, the open idea) lives in the address. A vote shows
// at once and settles on the api's answer; a refused one goes back and says why. Nothing of the editor is here: no
// sign-in, no plan, no Explorer.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import type { PublicRoadmap, RoadmapMyIdea } from '@liveplanner/api-schema';
import { useMediaQuery } from '@liveworkspace/ui';
import { useBrowserTabTitle } from '@liveworkspace/workbench/hooks/editor/useBrowserTabTitle';
import { formLookProps } from '@/components/forms/form-look';
import { MadeWithLiveplanner } from '@/components/forms/respond/MadeWithLiveplanner';
import {
  loadMyIdeas,
  loadPublicRoadmap,
  sendRoadmapVote,
  type VoteResult,
} from '@/lib/api/roadmaps-public';
import { publicBrowserId } from '@/lib/public-browser-id';
import { roadmapFromPath } from '@/lib/roadmap-path';
import { Callout } from '@liveworkspace/ui/callout';
import { RoadmapBoardView } from './RoadmapBoardView';
import type { CardHandlers } from './RoadmapColumn';
import { RoadmapHero } from './RoadmapHero';
import { RoadmapListView } from './RoadmapListView';
import { RoadmapToolbar } from './RoadmapToolbar';
import { myIdeaCount, setMyIdeaCount } from './roadmap-my-ideas';
import { QUIET_BUTTON } from './roadmap-ui';
import {
  EMPTY_VIEW,
  cardOrder,
  cardTypesOf,
  readViewState,
  shownColumns,
  viewSearch,
  type RoadmapViewState,
} from './roadmap-view-state';

// The tab's canvas style behind the page, fetched only for a tab that has one (as a form's page does).
const FormCanvasLayer = dynamic(
  () => import('@/components/forms/respond/FormCanvasLayer').then((m) => m.FormCanvasLayer),
  { ssr: false },
);
// The dialogs load when first opened, so the page's first paint carries none of them.
const IdeaDialog = dynamic(() => import('./IdeaDialog').then((m) => m.IdeaDialog), { ssr: false });
const SuggestIdeaDialog = dynamic(
  () => import('./SuggestIdeaDialog').then((m) => m.SuggestIdeaDialog),
  { ssr: false },
);
const YourIdeasDialog = dynamic(() => import('./YourIdeasDialog').then((m) => m.YourIdeasDialog), {
  ssr: false,
});

type PageState =
  | { kind: 'loading' }
  | { kind: 'not_found' }
  | { kind: 'error' }
  // Read too often from this network: read again once the limit's window is over.
  | { kind: 'busy'; retryAfterMs: number }
  | { kind: 'ready'; planId: string; code: string; browser: string; data: PublicRoadmap };

// What the page says when a vote is refused.
const VOTE_MESSAGES: Record<Exclude<VoteResult['kind'], 'ok'>, string> = {
  gone: 'That idea isn’t on the roadmap any more.',
  full: 'This idea has all the votes it can take.',
  busy: 'Voting is busy. Try again in a few minutes.',
  failed: 'We couldn’t save your vote. Check your connection and try again.',
};

// The roadmap with one card's vote set.
function withVote(data: PublicRoadmap, cardId: string, votes: number, voted: boolean) {
  return {
    ...data,
    columns: data.columns.map((col) => ({
      ...col,
      cards: col.cards.map((c) => (c.id === cardId ? { ...c, votes, voted } : c)),
    })),
  };
}

// Below Tailwind's sm: a phone, where the list is the default view.
const PHONE = '(max-width: 639.98px)';

type Dialog = 'suggest' | 'mine' | null;

export function RoadmapPage() {
  const [page, setPage] = useState<PageState>({ kind: 'loading' });
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<RoadmapViewState>(EMPTY_VIEW);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [mine, setMine] = useState<RoadmapMyIdea[] | null>(null);
  const [mineCount, setMineCount] = useState(0);
  const browser = useRef<string>('');
  const phone = useMediaQuery(PHONE);

  const load = useCallback(() => {
    const at = roadmapFromPath(window.location.pathname);
    if (at) browser.current ||= publicBrowserId();
    // Every state lands after an await, an address that cannot be a roadmap's included.
    void (
      at
        ? loadPublicRoadmap(at.planId, at.code, browser.current)
        : Promise.resolve({ kind: 'not_found' as const })
    ).then((r) =>
      setPage(
        r.kind === 'ok' && at
          ? { kind: 'ready', ...at, browser: browser.current, data: r.data }
          : r.kind === 'ok'
            ? { kind: 'not_found' }
            : r,
      ),
    );
  }, []);
  useEffect(load, [load]);
  const retry = () => {
    setPage({ kind: 'loading' });
    load();
  };
  // Busy: a read of its own once the limit's window is over (and again after each busy answer, one a window, so it
  // never adds to the limit); Try Again reads at once.
  const busy = page.kind === 'busy' ? page : null;
  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(load, busy.retryAfterMs);
    return () => window.clearTimeout(timer);
  }, [busy, load]);

  // What the visitor looks at, from the address; Back and Forward move through opened ideas. `viewRef` holds the
  // latest, so a change writes the address once, outside React's state updates.
  // Whether the open idea was pushed onto the history by this page, so closing it goes Back rather than leaving an
  // entry that would open it again.
  const pushedIdea = useRef(false);
  const viewRef = useRef(view);
  const applyView = useCallback((next: RoadmapViewState) => {
    viewRef.current = next;
    setView(next);
  }, []);
  useEffect(() => {
    const read = () => {
      applyView(readViewState(window.location.search));
      // Back or Forward moved the address: whatever was pushed is behind it now.
      pushedIdea.current = false;
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [applyView]);
  const changeView = useCallback(
    (next: Partial<RoadmapViewState>) => {
      const v = viewRef.current;
      const merged = { ...v, ...next };
      const url = `${window.location.pathname}${viewSearch(merged)}`;
      // Opening an idea is a step Back undoes; everything else replaces the address as it changes.
      if (next.idea && !v.idea) {
        window.history.pushState(null, '', url);
        pushedIdea.current = true;
      } else window.history.replaceState(null, '', url);
      if (!merged.idea) pushedIdea.current = false;
      applyView(merged);
    },
    [applyView],
  );

  const ready = page.kind === 'ready' ? page : null;
  const code = ready?.code ?? null;
  // Your Ideas: asked for only in a browser that has sent one here.
  useEffect(() => {
    if (!code) return;
    // oxlint-disable-next-line react/set-state-in-effect -- the count lives in localStorage, read once the code is known
    setMineCount(myIdeaCount(code));
  }, [code]);
  const readMine = useCallback(() => {
    if (!ready) return;
    void loadMyIdeas(ready.planId, ready.code, browser.current).then((ideas) => {
      if (!ideas) return;
      setMine(ideas);
      setMineCount(ideas.length);
      setMyIdeaCount(ready.code, ideas.length);
    });
  }, [ready]);
  useEffect(() => {
    if (mineCount > 0 && mine === null) readMine();
  }, [mineCount, mine, readMine]);

  async function vote(cardId: string, up: boolean) {
    if (page.kind !== 'ready') return;
    const card = page.data.columns.flatMap((c) => c.cards).find((c) => c.id === cardId);
    if (!card) return;
    const before = { votes: card.votes ?? 0, voted: card.voted === true };
    setNotice(null);
    setPending((p) => new Set(p).add(cardId));
    // Shown at once; the api's answer settles it.
    setPage((p) =>
      p.kind === 'ready'
        ? { ...p, data: withVote(p.data, cardId, Math.max(0, before.votes + (up ? 1 : -1)), up) }
        : p,
    );
    const r = await sendRoadmapVote(page.planId, page.code, {
      card: cardId,
      browser: browser.current,
      up,
    });
    setPending((p) => {
      const next = new Set(p);
      next.delete(cardId);
      return next;
    });
    if (r.kind === 'ok') {
      setPage((p) =>
        p.kind === 'ready' ? { ...p, data: withVote(p.data, cardId, r.votes, r.voted) } : p,
      );
      return;
    }
    setNotice(VOTE_MESSAGES[r.kind]);
    if (r.kind === 'gone') {
      load();
      return;
    }
    setPage((p) =>
      p.kind === 'ready' ? { ...p, data: withVote(p.data, cardId, before.votes, before.voted) } : p,
    );
  }

  const data = ready?.data ?? null;
  const shown = useMemo(() => (data ? shownColumns(data.columns, view) : []), [data, view]);
  const types = useMemo(() => (data ? cardTypesOf(data.columns) : []), [data]);
  const filtering = view.q.trim() !== '' || view.type !== null || view.voted;
  const mode = view.view ?? (phone ? 'list' : 'board');

  // The open idea: its card and column from the page, its place in the order the page shows.
  const open = useMemo(() => {
    if (!data || !view.idea) return null;
    for (const column of data.columns) {
      const card = column.cards.find((c) => c.id === view.idea);
      if (card) {
        const visible = cardOrder(shown);
        const order = visible.includes(card.id) ? visible : cardOrder(data.columns);
        return { card, column, order, at: order.indexOf(card.id) };
      }
    }
    return null;
  }, [data, shown, view.idea]);
  // A link naming a card the page no longer shows: say so, and drop it from the address.
  useEffect(() => {
    if (data && view.idea && !open) {
      // oxlint-disable-next-line react/set-state-in-effect -- the address (outside React) named a card the read lacks
      setNotice('That idea isn’t on the roadmap any more.');
      changeView({ idea: null });
    }
  }, [data, view.idea, open, changeView]);
  const closeIdea = useCallback(() => {
    if (pushedIdea.current) {
      pushedIdea.current = false;
      // Back to the address before it opened (popstate reads it again); the filters cannot change while it is open.
      window.history.back();
      return;
    }
    changeView({ idea: null });
  }, [changeView]);

  const handlers: CardHandlers = {
    voting: data?.voting ?? false,
    pending,
    onVote: (id, up) => void vote(id, up),
    onOpen: (id) => {
      setDialog(null);
      changeView({ idea: id });
    },
  };

  useBrowserTabTitle(data ? `${data.title} | liveplanner` : null);

  // The board tab's look (its theme, finish and font) dresses the whole page, the backdrop included.
  const look = data ? formLookProps(data.look) : null;
  const where = ready ? { planId: ready.planId, code: ready.code, browser: ready.browser } : null;
  return (
    <main
      {...look}
      style={
        look && data
          ? ({
              ...look.style,
              '--bd-light': data.look.backdrop.light,
              '--bd-dark': data.look.backdrop.dark,
            } as CSSProperties)
          : undefined
      }
      className={`min-h-dvh pb-16 pt-4 sm:pt-8 ${
        look ? 'bg-[var(--bd-light)] dark:bg-[var(--bd-dark)]' : 'bg-slate-50 dark:bg-slate-950'
      }`}
      data-roadmap-state={page.kind}
    >
      {data?.look.canvas ? <FormCanvasLayer canvas={data.look.canvas} /> : null}
      <div className="relative">
        {page.kind === 'loading' ? <Skeleton /> : null}
        {page.kind === 'not_found' ? (
          <Notice
            title="This roadmap isn’t available"
            body="It may have been unpublished, or the link may be wrong."
          />
        ) : null}
        {page.kind === 'error' ? (
          <Notice
            title="We couldn’t load this roadmap"
            body="Check your connection and try again."
            action={{ label: 'Try Again', run: retry }}
          />
        ) : null}
        {page.kind === 'busy' ? (
          <Notice
            title="This roadmap is busy"
            body={`Lots of people are looking right now. It tries again in ${waitPhrase(page.retryAfterMs)}.`}
            action={{ label: 'Try Again', run: retry }}
          />
        ) : null}
        {data && where ? (
          <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
            <RoadmapHero
              data={data}
              myIdeas={mineCount}
              onSuggest={() => setDialog('suggest')}
              onMyIdeas={() => {
                setDialog('mine');
                readMine();
              }}
            />
            <div className="sticky top-0 z-20 -mx-4 mt-4 bg-[color-mix(in_srgb,var(--bd-light)_82%,transparent)] px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 dark:bg-[color-mix(in_srgb,var(--bd-dark)_82%,transparent)]">
              <RoadmapToolbar
                state={view}
                view={mode}
                voting={data.voting}
                types={types}
                onChange={changeView}
              />
            </div>
            <div role="status" aria-live="polite">
              {notice ? (
                <Callout tone="warning" size="md" className="mb-3 w-fit">
                  {notice}
                </Callout>
              ) : null}
            </div>
            <div className="mt-2">
              {filtering && shown.every((c) => c.cards.length === 0) ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/50">
                  <p className="text-[15px] font-medium text-slate-700 dark:text-slate-200">
                    {view.q.trim()
                      ? `No ideas match “${view.q.trim()}”.`
                      : 'No ideas match these filters.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => changeView({ q: '', type: null, voted: false })}
                    className={`mt-4 h-10 px-4 text-[14px] ${QUIET_BUTTON}`}
                  >
                    {view.q.trim() ? 'Clear Search' : 'Clear Filters'}
                  </button>
                </div>
              ) : mode === 'list' ? (
                <RoadmapListView columns={shown} handlers={handlers} />
              ) : (
                <RoadmapBoardView columns={shown} filtering={filtering} handlers={handlers} />
              )}
            </div>
            <footer className="mt-12 flex justify-center">
              <MadeWithLiveplanner />
            </footer>
            {open ? (
              <IdeaDialog
                look={data.look}
                where={where}
                card={open.card}
                column={{ name: open.column.name, color: open.column.color ?? null }}
                position={{ at: open.at, of: open.order.length }}
                voting={data.voting}
                pending={pending.has(open.card.id)}
                onVote={(up) => void vote(open.card.id, up)}
                onStep={(by) => {
                  const next = open.order[open.at + by];
                  if (next) changeView({ idea: next });
                }}
                onClose={closeIdea}
              />
            ) : null}
            {dialog === 'suggest' && data.ideas ? (
              <SuggestIdeaDialog
                look={data.look}
                where={where}
                roadmapTitle={data.title}
                columns={data.columns}
                voting={data.voting}
                pending={pending}
                onVote={(id, up) => void vote(id, up)}
                onSent={() => {
                  setMineCount((n) => {
                    setMyIdeaCount(where.code, n + 1);
                    return n + 1;
                  });
                  setMine(null);
                  load();
                }}
                onOpenIdea={(id) => {
                  setDialog(null);
                  changeView({ idea: id });
                }}
                onClose={() => setDialog(null)}
              />
            ) : null}
            {dialog === 'mine' ? (
              <YourIdeasDialog
                look={data.look}
                ideas={mine}
                onOpenIdea={(id) => {
                  setDialog(null);
                  changeView({ idea: id });
                }}
                onClose={() => setDialog(null)}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}

// How long the busy page waits, in words: "a minute" for the limiter's own window.
export function waitPhrase(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} seconds`;
  if (s < 120) return 'a minute';
  return `${Math.round(s / 60)} minutes`;
}

function Skeleton() {
  return (
    <div
      role="status"
      aria-busy
      aria-label="Loading the roadmap"
      className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 px-4 sm:px-6"
    >
      <div className="h-44 w-full animate-pulse rounded-3xl bg-white/70 motion-reduce:animate-none dark:bg-slate-900/70" />
      <div className="h-10 w-full max-w-sm animate-pulse rounded-lg bg-white/70 motion-reduce:animate-none dark:bg-slate-900/70" />
      <div className="mt-4 flex flex-col gap-4 sm:flex-row">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-72 animate-pulse rounded-2xl bg-white/70 motion-reduce:animate-none sm:w-[320px] dark:bg-slate-900/70"
          />
        ))}
      </div>
    </div>
  );
}

function Notice({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; run: () => void };
}) {
  return (
    <div className="mx-auto max-w-[640px] px-4">
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm dark:border-slate-700/80 dark:bg-slate-900">
        <h1 className="text-[22px] font-semibold text-slate-900 dark:text-slate-50">{title}</h1>
        <p className="mt-2 text-[15px] text-slate-600 dark:text-slate-300">{body}</p>
        {action ? (
          <button
            type="button"
            onClick={action.run}
            className="mt-5 h-10 cursor-pointer rounded-lg bg-brand-700 px-5 text-[14px] font-semibold text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            {action.label}
          </button>
        ) : null}
        <p className="mt-8">
          <MadeWithLiveplanner />
        </p>
      </div>
    </div>
  );
}
