'use client';

// Recent (docs/specs/030-knowledgebase/sidebar-views.md "Recent"): what changed in the knowledgebase, newest first,
// under day headings, filtered by who. Read when it is shown, when the window takes the focus and every minute while
// shown; a newer read adds to the top and never moves what is under the pointer. Show More reads the next 40. Each
// row's disc is the page header's (PageMakersStack's MakerDisc): a person on their colour, an agent "Claude for Ada"
// as the sparkle on its owner's.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityEntry } from '@liveknowledge/api-schema';
import { Tooltip } from '@liveknowledge/ui';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { MakerDisc } from '@/components/knowledge/PageMakersStack';
import { selectPage } from '@/components/page-tree/select-page';
import { useToast } from '@/hooks/ui/useToast';
import { apiActivity } from '@/lib/api/knowledge';
import {
  activityLine,
  longWhen,
  mergeActivity,
  recentEmptyLine,
  recentFilterKeeps,
  recentGroups,
  recentWho,
  shortWhen,
} from '@/lib/knowledge/recent-activity';
import {
  sidebarViewStore,
  useSidebarViewState,
  type RecentFilter,
} from '@/lib/knowledge/sidebar-view-store';
import { track } from '@/lib/telemetry';

/** How often Recent reads again while it is shown (ms). */
export const RECENT_REFRESH_MS = 60_000;

const FILTERS: { id: RecentFilter; label: string }[] = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'people', label: 'People' },
  { id: 'agents', label: 'Agents' },
  { id: 'me', label: 'Me' },
];

type Feed = { entries: ActivityEntry[]; more: boolean; loaded: boolean; failed: boolean };
const START: Feed = { entries: [], more: false, loaded: false, failed: false };

/** Whether a newer read reaches down to the rows already held. */
const joins = (fresh: readonly ActivityEntry[], held: readonly ActivityEntry[]) => {
  const ids = new Set(held.map((e) => e.id));
  return held.length === 0 || fresh.some((e) => ids.has(e.id));
};

function useActivityFeed() {
  const documentId = useEditorChrome((s) => s.documentId);
  const ownerId = useEditorChrome((s) => s.selfParticipant.id);
  const shareCode = useEditorChrome((s) => s.sessionShareCode);
  const [feed, setFeed] = useState<Feed>(START);
  // Another knowledgebase: its feed starts over (reset while rendering, not in an effect).
  const [feedFor, setFeedFor] = useState(documentId);
  if (feedFor !== documentId) {
    setFeedFor(documentId);
    setFeed(START);
  }
  const toast = useToast();
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);

  const refresh = useCallback(() => {
    if (!documentId || busy.current) return;
    busy.current = true;
    apiActivity({ ownerId, shareCode }, documentId)
      .then((body) =>
        setFeed((held) => ({
          // The first read is the list; a later one adds what is new to what is held (Show More's rows stay).
          // More new rows than one read holds, so none of these is among those held: the list starts over from them,
          // since rows between the two would be missing without a word. Show More reads on from there.
          ...(!held.loaded || (body.more && !joins(body.entries, held.entries))
            ? { entries: body.entries, more: body.more }
            : {
                entries: mergeActivity(body.entries, held.entries),
                more: held.entries.length > body.entries.length ? held.more : body.more,
              }),
          loaded: true,
          failed: false,
        })),
      )
      // Nothing read yet is a failure however many times it is tried, never an empty Recent.
      .catch(() =>
        setFeed((held) => ({ ...held, loaded: true, failed: !held.loaded || held.failed })),
      )
      .finally(() => {
        busy.current = false;
      });
  }, [documentId, ownerId, shareCode]);

  const showMore = useCallback(() => {
    const last = feed.entries[feed.entries.length - 1];
    if (!documentId || !last || loadingMore) return;
    setLoadingMore(true);
    track('UI', 'Used', 'RecentShowMore');
    apiActivity({ ownerId, shareCode }, documentId, { before: last })
      .then((body) =>
        setFeed((held) => ({
          ...held,
          entries: mergeActivity(body.entries, held.entries),
          more: body.more,
        })),
      )
      .catch(() => toast.error('Older changes could not load. Try again.'))
      .finally(() => setLoadingMore(false));
  }, [documentId, ownerId, shareCode, feed.entries, loadingMore, toast]);

  useEffect(() => {
    refresh();
    const onFocus = () => refresh();
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, RECENT_REFRESH_MS);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);
  return { feed, showMore, loadingMore };
}

function RecentRow({
  entry,
  now,
  touch,
  onOpen,
}: {
  entry: ActivityEntry;
  now: number;
  touch: boolean;
  onOpen: (tab: string) => void;
}) {
  // The page header's disc and name for whoever made the change (Work Tracker 1900).
  const maker = recentWho(entry);
  const who = maker.label;
  const what = activityLine(entry);
  const body = (
    <>
      <MakerDisc
        maker={maker}
        aria-hidden
        className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${touch ? 'size-7 text-[11px]' : 'size-6 text-[10px]'}`}
      />
      <span className="min-w-0 flex-1">
        {/* The full title, for a row too narrow to show it (quiet when it shows whole). */}
        <Tooltip label={entry.title || 'Untitled Page'}>
          <span
            className={`block truncate font-medium ${touch ? 'text-[15px]' : 'text-[13px]'} ${
              entry.trashed
                ? 'text-slate-500 line-through decoration-slate-300 dark:text-slate-400 dark:decoration-slate-600'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {entry.title || 'Untitled Page'}
          </span>
        </Tooltip>
        <span
          className={`mt-px block truncate text-slate-600 dark:text-slate-400 ${touch ? 'text-[13px]' : 'text-xs'}`}
        >
          {who} · {what}
          {/* A page moved to the Trash says so already. */}
          {entry.trashed && entry.kind !== 'deleted' ? ' · In the Trash' : ''}
        </span>
      </span>
      {/* The full date and time in a tooltip; a screen reader hears it in place of the short form. */}
      <Tooltip label={longWhen(entry.at)}>
        <time
          dateTime={new Date(entry.at).toISOString()}
          className="shrink-0 self-start pt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400"
        >
          <span aria-hidden="true">{shortWhen(entry.at, now)}</span>
          <span className="sr-only">{longWhen(entry.at)}</span>
        </time>
      </Tooltip>
    </>
  );
  const shape = `flex w-full items-center gap-2.5 rounded-lg px-2 text-left ${touch ? 'min-h-14 py-2' : 'min-h-11 py-1.5'}`;
  return (
    <li
      data-recent-row={entry.kind}
      className="motion-safe:transition-opacity motion-safe:duration-150 motion-safe:starting:opacity-0"
    >
      {entry.trashed ? (
        <div
          role="group"
          className={shape}
          aria-label={`${entry.title}, ${who}, ${what}, in the Trash`}
        >
          {body}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onOpen(entry.tab)}
          className={`${shape} cursor-pointer motion-safe:transition-colors motion-safe:duration-micro hover:bg-slate-200/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 dark:hover:bg-slate-800/60`}
        >
          {body}
        </button>
      )}
    </li>
  );
}

export function RecentFilters({ touch }: { touch: boolean }) {
  const documentId = useEditorChrome((s) => s.documentId);
  const { recentFilter } = useSidebarViewState(documentId);
  return (
    <div
      role="radiogroup"
      aria-label="Show changes by"
      className="flex flex-wrap gap-1 px-3 pb-1 pt-2"
    >
      {FILTERS.map((f) => {
        const on = f.id === recentFilter;
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              if (!documentId || on) return;
              track('UI', 'Used', `RecentFilter${f.label}`);
              sidebarViewStore.setRecentFilter(documentId, f.id);
            }}
            className={`cursor-pointer rounded-full border font-medium motion-safe:transition-colors motion-safe:duration-micro focus-visible:outline-2 focus-visible:outline-brand-600 ${
              touch ? 'h-9 px-3.5 text-[13px]' : 'h-6 px-2 text-xs'
            } ${
              on
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-slate-100'
            }`}
          >
            <span className="text-optical-line">{f.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function RecentView({
  touch = false,
  now,
  onOpened,
}: {
  touch?: boolean;
  now: number;
  onOpened?: () => void;
}) {
  const chrome = useEditorChromeStore();
  const documentId = useEditorChrome((s) => s.documentId);
  const { recentFilter } = useSidebarViewState(documentId);
  const { feed, showMore, loadingMore } = useActivityFeed();
  const shown = useMemo(
    () => feed.entries.filter((e) => recentFilterKeeps(recentFilter, e)),
    [feed.entries, recentFilter],
  );
  const groups = useMemo(() => recentGroups(shown, now), [shown, now]);
  const onOpen = useCallback(
    (tab: string) => {
      track('UI', 'Used', 'RecentOpen');
      selectPage(chrome.get(), tab);
      onOpened?.();
    },
    [chrome, onOpened],
  );
  return (
    <div data-recent="" className="pb-2">
      {!feed.loaded ? (
        <div aria-hidden className="space-y-1 px-2 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex h-11 items-center gap-2.5 px-2">
              <span className="h-6 w-6 rounded-full bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800" />
              <span className="flex-1 space-y-1.5">
                <span className="block h-2.5 w-2/3 rounded bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800" />
                <span className="block h-2 w-1/3 rounded bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800/70" />
              </span>
            </div>
          ))}
        </div>
      ) : feed.failed ? (
        <p className="px-4 pt-4 text-xs text-slate-500 dark:text-slate-400">
          Recent could not load. It tries again in a minute.
        </p>
      ) : groups.length === 0 ? (
        <p className="px-4 pt-4 text-xs text-slate-500 dark:text-slate-400">
          {recentEmptyLine(recentFilter)}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.day} aria-label={g.day} className="mt-1.5">
            <h3
              className={`flex items-center px-3.5 text-xs font-semibold text-slate-500 dark:text-slate-400 ${touch ? 'h-9' : 'h-7'}`}
            >
              {g.day}
            </h3>
            <ul className="px-1">
              {g.entries.map((entry) => (
                <RecentRow key={entry.id} entry={entry} now={now} touch={touch} onOpen={onOpen} />
              ))}
            </ul>
          </section>
        ))
      )}
      {feed.loaded && feed.more ? (
        <div className="px-3 pt-2">
          <button
            type="button"
            onClick={showMore}
            disabled={loadingMore}
            className={`w-full cursor-pointer rounded-md text-xs font-medium text-slate-600 motion-safe:transition-colors motion-safe:duration-micro hover:bg-slate-200/60 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-60 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 ${touch ? 'h-11' : 'h-8'}`}
          >
            {loadingMore ? 'Loading…' : 'Show More'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
