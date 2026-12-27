'use client';

// The editors' panel's widgets about the item open there, and its Recent (liveworkspace/docs/specs/004-index/
// one-explorer.md "The editors' panel: a mini dashboard", Work Tracker 1858): each a space Dashboard's card, with the
// rows Recently Changed and Waiting on Me draw. Comments Here narrows the Explorer's one Inbox read to the open item;
// Here Now asks the index for the item's call and reads the every-space Dashboard's past hour of edits, which Live Now
// shares; Recent is one page of what the person opened. A chunk of its own, loaded only while one of them is shown.

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { CompactEmptyState } from '@liveworkspace/ui';
import type { InboxAction, InboxThread, ItemCall } from '@liveworkspace/index-client';
import { useItemList } from '../../data/useItemList';
import { jumpBackInLoader } from '../../data/viewLists';
import type { ShownItem } from '../../data/overlay';
import { useNow } from '../../time';
import { FOCUS_RING } from '../../ui/classes';
import { ActionIcon, ClockIcon, CommentIcon, EyeIcon, VideoIcon } from '../../ui/icons';
import { useExplorer } from '../context';
import { editorWords } from '../home/live-info';
import { callWords, Faces } from '../home/HomeItem';
import { JoinIcon } from '../home/home-icons';
import { openInPlace } from '../inbox/open-in-place';
import { DashCard } from './DashCard';
import { CardLink } from './DashLink';
import { agoWords } from './dash-model';
import { Body, count, ItemRow, PlaceRow, SHOWN } from './MoreCards';
import { useSpaceDash } from './useSpaceDash';

/** One row of Comments Here: an open thread or an open action on the item. */
export type HereRow =
  | { kind: 'thread'; at: number; row: InboxThread }
  | { kind: 'action'; at: number; row: InboxAction };

/** The open threads and actions on `itemId` the Inbox read holds, the newest first. Linear in the Inbox's rows. */
export function commentsHere(
  inbox: { threads?: readonly InboxThread[]; actions?: readonly InboxAction[] } | null,
  itemId: string | null,
): HereRow[] {
  if (!inbox || !itemId) return [];
  const rows: HereRow[] = [];
  for (const t of inbox.threads ?? [])
    if (t.itemId === itemId && !t.resolved) rows.push({ kind: 'thread', at: t.latestAt, row: t });
  for (const a of inbox.actions ?? [])
    if (a.itemId === itemId && a.status === 'open')
      rows.push({ kind: 'action', at: a.updatedAt, row: a });
  return rows.sort((x, y) => y.at - x.at);
}

/** A row's line, its parts joined by a dot: a part that is empty (a push without the tab's name, which is optional
 *  in the collab contract, or the time before the clock is read) is left out rather than leaving "Priya · · now". */
export const metaLine = (...parts: readonly (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

// A row's place is in the item open in the editor: a plain click loads it in full, as the Inbox's Open does there.
const openHere = (href: string, e: MouseEvent<HTMLAnchorElement>) => {
  openInPlace(e, href);
};

/** Comments Here: the open comment threads and actions on the item open in the editor. */
export function CommentsHereCard({ itemId }: { itemId: string | null }) {
  const { inbox, viewerId } = useExplorer();
  const now = useNow();
  const rows = useMemo(() => commentsHere(inbox.data, itemId), [inbox.data, itemId]);
  return (
    <DashCard
      id="comments-here"
      title="Comments Here"
      count={rows.length > 0 ? `${rows.length} open` : null}
      busy={inbox.loading}
      link={<CardLink view={{ kind: 'inbox' }} label="Comments" />}
    >
      <Body
        loading={inbox.loading && !inbox.data}
        failed={inbox.error && !inbox.data}
        failedWords="Couldn’t load the comments here."
        empty={
          <CompactEmptyState
            icon={<CommentIcon />}
            title="No open comments here"
            description="Open threads and actions on this item show up here, the newest first."
          />
        }
      >
        {rows.length === 0
          ? null
          : rows.slice(0, SHOWN).map((r) => {
              const when = now ? agoWords(r.at, now) : '';
              if (r.kind === 'thread')
                return (
                  <PlaceRow
                    key={`t:${r.row.tabId}:${r.row.elementId}`}
                    app={r.row.app}
                    itemId={r.row.itemId}
                    place={{ tabId: r.row.tabId, elementId: r.row.elementId, open: 'comments' }}
                    icon={<CommentIcon />}
                    title={r.row.latestText || 'A comment'}
                    line={metaLine(r.row.latestAuthorName || 'Someone', r.row.tabName, when)}
                    onOpen={openHere}
                  />
                );
              const mine = r.row.assigneeId !== null && r.row.assigneeId === viewerId;
              const forWhom = mine
                ? 'Action for you'
                : r.row.assigneeName
                  ? `Action for ${r.row.assigneeName}`
                  : 'Action';
              return (
                <PlaceRow
                  key={`a:${r.row.actionId}`}
                  app={r.row.app}
                  itemId={r.row.itemId}
                  place={{ tabId: r.row.tabId, elementId: r.row.elementId, open: 'action' }}
                  icon={<ActionIcon />}
                  title={r.row.name || 'An action'}
                  line={metaLine(forWhom, r.row.tabName, when)}
                  onOpen={openHere}
                />
              );
            })}
      </Body>
    </DashCard>
  );
}

/** The item's live call, as `GET /items/:id/calls` answers it: undefined while it is asked, null for none (or a read
 *  that failed, which says nothing is known). */
function useLiveCall(itemId: string | null): ItemCall | null | undefined {
  // Asked again, quietly, when the person comes back to the page, as the widgets beside it are.
  const { client, returns } = useExplorer();
  const [had, setHad] = useState<{ id: string | null; call: ItemCall | null } | null>(null);
  useEffect(() => {
    if (!itemId) return;
    const ctl = new AbortController();
    client.itemCalls(itemId, { signal: ctl.signal }).then(
      (r) => setHad({ id: itemId, call: r.live && r.live.live ? r.live : null }),
      () => {
        if (!ctl.signal.aborted) setHad({ id: itemId, call: null });
      },
    );
    return () => ctl.abort();
  }, [client, itemId, returns]);
  if (!itemId) return null;
  return had?.id === itemId ? had.call : undefined;
}

/** Here Now: who is in the open item's call (with Join), and who else edited it in the past hour. */
export function HereNowCard({ itemId }: { itemId: string | null }) {
  const { viewerId } = useExplorer();
  const now = useNow();
  const call = useLiveCall(itemId);
  const { dash, error } = useSpaceDash(null, true);
  const edit = useMemo(() => {
    const row = dash?.live.find((l) => l.item.id === itemId && l.editor);
    if (!row?.editor) return null;
    const named = editorWords(row.editor, viewerId);
    // The reader's own edit is not someone else being here; an agent's for them still is.
    if (named.mine && !row.editor.agent) return null;
    return { ...named, at: row.editedAt };
  }, [dash, itemId, viewerId]);
  const loading = call === undefined || (dash === null && !error);
  const people = call ? callWords(call) : '';
  return (
    <DashCard
      id="here-now"
      title="Here Now"
      busy={loading}
      link={
        <span className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
          Past Hour
        </span>
      }
    >
      <Body
        loading={loading}
        failed={false}
        failedWords=""
        empty={
          <CompactEmptyState
            icon={<EyeIcon />}
            title="Nobody else here now"
            description="When someone calls about this or edits it, they show up here."
          />
        }
      >
        {!call && !edit ? null : (
          <>
            {call ? (
              <li className="min-w-0">
                <div
                  data-here-now="call"
                  className="flex h-12 min-w-0 items-center gap-3 rounded-[10px] px-1.5"
                >
                  <span
                    aria-hidden
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 ring-1 ring-red-200/80 [&_svg]:size-4 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-400/30"
                  >
                    <VideoIcon />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13.5px] font-medium leading-5 text-slate-900 dark:text-slate-100">
                      In a call
                    </span>
                    <span className="truncate text-xs leading-[18px] text-slate-500 dark:text-slate-400">
                      {people}
                    </span>
                  </span>
                  <Faces names={call.names} />
                  {call.link ? (
                    <a
                      href={call.link}
                      target="_blank"
                      rel="noopener"
                      aria-label="Join the call"
                      className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[12px] font-bold text-white shadow-sm transition duration-micro hover:bg-red-700 pointer-coarse:h-11 ${FOCUS_RING}`}
                    >
                      <JoinIcon size={13} />
                      Join
                    </a>
                  ) : null}
                </div>
              </li>
            ) : null}
            {edit ? (
              <li className="min-w-0">
                <div
                  data-here-now="edit"
                  className="flex h-12 min-w-0 items-center gap-3 rounded-[10px] px-1.5"
                >
                  {edit.face ? (
                    <Faces names={[edit.face]} size={32} />
                  ) : (
                    <span
                      aria-hidden
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 ring-1 ring-slate-200/80 [&_svg]:size-4 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700"
                    >
                      <ClockIcon />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13.5px] font-medium leading-5 text-slate-900 dark:text-slate-100">
                      {`${edit.who} edited`}
                    </span>
                    <span className="truncate text-xs leading-[18px] text-slate-500 dark:text-slate-400">
                      {now ? agoWords(edit.at, now) : ''}
                    </span>
                  </span>
                </div>
              </li>
            ) : null}
          </>
        )}
      </Body>
    </DashCard>
  );
}

const live = (i: ShownItem) => i.trashedAt === null && !i.hiddenFromRecent;

/** Recent: what the person opened last, the item open in the editor left out. One page of the index's Recent. */
export function RecentCard({ currentId }: { currentId: string | null }) {
  const { client, overlay, epoch, returns } = useExplorer();
  const now = useNow();
  // Most used rides with Recent's page; one more than shown, so leaving out the open item still fills the card.
  const load = useMemo(() => jumpBackInLoader(client, 1, SHOWN + 1), [client]);
  const list = useItemList({
    key: 'panel-recent',
    load,
    overlay,
    belongs: live,
    epoch,
    fresh: returns,
  });
  const rows = useMemo(
    () =>
      list.items
        .filter((i) => i.id !== currentId && i.lastOpenedAt !== null)
        .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
        .slice(0, SHOWN),
    [list.items, currentId],
  );
  return (
    <DashCard
      id="recent"
      title="Recent"
      count={count(rows.length)}
      busy={list.loading}
      link={<CardLink view={{ kind: 'recent' }} label="See All" />}
    >
      <Body
        loading={list.loading}
        failed={Boolean(list.error)}
        failedWords="Couldn’t load what you opened."
        empty={
          <CompactEmptyState
            icon={<ClockIcon />}
            title="Nothing else opened yet"
            description="What you open shows up here, the last first."
          />
        }
      >
        {rows.length === 0
          ? null
          : rows.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                line={now && item.lastOpenedAt ? `Opened ${agoWords(item.lastOpenedAt, now)}` : ''}
              />
            ))}
      </Body>
    </DashCard>
  );
}
