'use client';

// The seven dashboard widgets added on 2026-12-13 (liveworkspace/docs/specs/004-index/one-explorer.md "One set of
// widgets"): Waiting on Me, Due Soon, Calls, Pinned, Form Responses, Automations and Most Used. Each is the space
// Dashboard's card shell; Home draws the Inbox-based ones across every space. Nothing here reads on its own: the
// Inbox's rows are the Explorer's one Inbox read, the rest the Dashboard's one read, each narrowed to its space.

import { kindOfApp } from '../../words';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { CompactEmptyState, Tooltip } from '@liveworkspace/ui';
import type { InboxCallInvite, ItemPresence, ItemApp } from '@liveworkspace/index-client';
import type { ShownItem } from '../../data/overlay';
import { useNow } from '../../time';
import { FOCUS_ROW } from '../../ui/classes';
import {
  ActionIcon,
  AskIcon,
  AtSignIcon,
  CardIcon,
  FormIcon,
  InboxIcon,
  ItemIcon,
  VideoIcon,
  ZapIcon,
} from '../../ui/icons';
import type { ItemPlace } from '../../types';
import { PinIcon } from '../home/home-icons';
import { useExplorer } from '../context';
import { HomeItemMenu, HomeItemName, useHomeItem } from '../home/HomeItem';
import { rowOn, threadMentioner, threadSigner } from '../inbox/comment-rules';
import { entryPlace, threadKind } from '../inbox/inbox-entry-place';
import { openInPlace } from '../inbox/open-in-place';
import { CardRow } from '../home/MyCardsWidget';
import { DashCard, DashUnread } from './DashCard';
import { RowsSkeleton } from './DashSkeleton';
import { agoWords } from './dash-model';
import {
  dueSoon,
  formRows,
  inviteRows,
  noticeRows,
  waitingRows,
  type DashSpace,
  type WaitingRow,
} from './more-cards-model';
import { ItemMark } from '../../files/FileSign';

/** The most rows each of these cards lists; the rest wait in the Inbox or the space's views. */
export const SHOWN = 6;

/** A card's body: its skeleton's room, so the cards under it never move when the read lands; a message in its
 *  middle, or the rows. */
export function Body({
  loading,
  failed,
  failedWords,
  empty,
  children,
}: {
  loading: boolean;
  failed: boolean;
  failedWords: string;
  empty: ReactNode;
  children: ReactNode | null;
}) {
  return (
    <div data-space-dash-room="" className="grid grid-cols-[minmax(0,1fr)] [&>*]:[grid-area:1/1]">
      <RowsSkeleton ghost={!loading} />
      {loading ? null : failed ? (
        <div className="self-center">
          <DashUnread>{failedWords}</DashUnread>
        </div>
      ) : children === null ? (
        <div className="self-center">{empty}</div>
      ) : (
        <ul className="m-0 flex list-none flex-col self-start p-0">{children}</ul>
      )}
    </div>
  );
}

/** A line's parts joined by a dot: an empty one (a push without the tab's name, which is optional in the collab
 *  contract, or the time before the clock is read) is left out rather than leaving "Priya · · now". */
export const metaLine = (...parts: readonly (string | null | undefined)[]): string =>
  parts.filter(Boolean).join(' · ');

// What a row is on gives way before the rest, down to room for a card's number and about ten letters of its name
// ("WI-12 Investiga…"), then who does; a name no longer than that is never cut.
// The factor is huge so who keeps every pixel until then: a share as small as 1/1000 of the overflow still
// draws an ellipsis over its last letters.
const aboutWidth = (about: string) =>
  about.length > 17 ? 'min-w-[13ch] shrink-[999999]' : 'shrink-0';

const DOT = <span className="shrink-0 whitespace-pre"> · </span>;

/** A row that opens a place in an item: an Inbox row's (a comment, an action, a form, a notice). */
export const PlaceRow = memo(function PlaceRow({
  app,
  itemId,
  place,
  icon,
  title,
  about,
  line,
  said,
  when,
}: {
  app: ItemApp;
  itemId: string;
  place?: ItemPlace;
  icon: ReactNode;
  title: string;
  /** What it is on, before the line ("WI-12 Fix login"): cut first. */
  about?: string | null;
  /** Who and what: cut next. */
  line?: string;
  /** The line's phrase where `line` shortens it because the row's icon says the rest ("Priya mentioned you" for
   *  "Priya"): what the row's name and its tooltip say. */
  said?: string;
  /** When: always whole. */
  when?: string;
}) {
  const { itemHref, Link } = useExplorer();
  const href = itemHref({ id: itemId, app, kind: kindOfApp(app), sharedVia: null }, place);
  const spoken = said ?? line;
  const full = metaLine(about, spoken, when);
  // The tooltip wraps the line, while the link around it is what takes keyboard focus.
  const [focused, setFocused] = useState(false);
  return (
    <li className="min-w-0" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <Link
        href={href}
        // A place in the item open in the editor is a full load of it, as the Inbox's Open is: a link would only move
        // the address (inbox/open-in-place.ts).
        onClick={place ? (e) => void openInPlace(e, href) : undefined}
        aria-label={[title, about, metaLine(spoken, when)].filter(Boolean).join(', ')}
        className={`flex h-12 min-w-0 items-center gap-3 rounded-[10px] px-1.5 transition duration-micro hover:bg-slate-50 dark:hover:bg-slate-700/50 ${FOCUS_ROW}`}
      >
        <span
          aria-hidden
          className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 ring-1 ring-slate-200/80 [&_svg]:size-4 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700"
        >
          {icon}
          <span className="absolute -bottom-1 -right-1">
            <ItemMark item={{ app, title: about ?? '' }} size={12} />
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13.5px] font-medium leading-5 text-slate-900 dark:text-slate-100">
            {title}
          </span>
          {/* The whole line on hover or keyboard focus, once it is cut or shortened; the row's own name says it to a
              screen reader. */}
          <Tooltip label={full} focused={focused}>
            <span
              data-row-line=""
              aria-label={said ? full : undefined}
              className="flex min-w-0 text-xs leading-[18px] text-slate-500 dark:text-slate-400"
            >
              {about ? <span className={`truncate ${aboutWidth(about)}`}>{about}</span> : null}
              {about && line ? DOT : null}
              {line ? <span className="min-w-0 truncate">{line}</span> : null}
              {when && (about || line) ? DOT : null}
              {when ? <span className="shrink-0 whitespace-nowrap">{when}</span> : null}
            </span>
          </Tooltip>
        </span>
      </Link>
    </li>
  );
});

/** A row that is an item, with its ⋯ menu, right-click, rename and drag, as Recently Changed's. */
export const ItemRow = memo(function ItemRow({ item, line }: { item: ShownItem; line: ReactNode }) {
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  return (
    <li className="min-w-0">
      <div
        data-item-card={item.id}
        data-space-dash-row=""
        className="group relative min-w-0"
        onContextMenu={handle.menu.onContextMenu}
        {...handle.drag}
      >
        <Link
          href={bits.href}
          aria-label={title}
          className={`flex h-12 min-w-0 items-center gap-3 rounded-[10px] px-1.5 pr-11 transition duration-micro hover:bg-slate-50 dark:hover:bg-slate-700/50 ${FOCUS_ROW}`}
        >
          <span
            aria-hidden
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-200/80 dark:bg-slate-900/60 dark:ring-slate-700"
          >
            <ItemMark item={item} size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <HomeItemName
              handle={handle}
              item={item}
              className="text-[13.5px] font-medium leading-5 text-slate-900 dark:text-slate-100"
            />
            <span className="truncate text-xs leading-[18px] text-slate-500 dark:text-slate-400">
              {line}
            </span>
          </span>
        </Link>
        <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2">
          <HomeItemMenu handle={handle} item={item} />
        </span>
      </div>
    </li>
  );
});

export const count = (n: number) => (n > 0 ? String(n) : null);

/** Waiting on Me: what asks something of the reader in this space, the newest first. */
export function WaitingCard({ space }: { space: DashSpace }) {
  const { inbox, viewerId, inScope } = useExplorer();
  const now = useNow();
  const rows = useMemo(
    () => waitingRows(inbox.data, viewerId, space, inScope),
    [inbox.data, viewerId, space, inScope],
  );
  return (
    <DashCard id="waiting" title="Waiting on Me" count={count(rows.length)} busy={inbox.loading}>
      <Body
        loading={inbox.loading && !inbox.data}
        failed={inbox.error && !inbox.data}
        failedWords="Couldn’t load what waits on you."
        empty={
          <CompactEmptyState
            icon={<InboxIcon />}
            title="Nothing waiting on you"
            description="Mentions, questions, actions and requests for you show up here."
          />
        }
      >
        {rows.length === 0
          ? null
          : rows
              .slice(0, SHOWN)
              .map((r) => <WaitingItem key={`${r.kind}:${keyOf(r)}`} r={r} now={now} />)}
      </Body>
    </DashCard>
  );
}

const keyOf = (r: WaitingRow) =>
  r.kind === 'thread'
    ? `${r.row.itemId}:${r.row.tabId}:${r.row.elementId}`
    : r.kind === 'action'
      ? `${r.row.itemId}:${r.row.actionId}`
      : r.kind === 'suggestion'
        ? r.row.suggestionId
        : r.row.id;

function WaitingItem({ r, now }: { r: WaitingRow; now: number }) {
  const { viewerId } = useExplorer();
  const when = now ? agoWords(r.at, now) : '';
  if (r.kind === 'thread') {
    // The icon says why the row is here, so the line says only who.
    const who = !r.row.asks
      ? threadMentioner(r.row, viewerId)
      : r.row.latestAgent
        ? threadSigner(r.row, viewerId)
        : 'An assistant';
    return (
      <PlaceRow
        app={r.row.app}
        itemId={r.row.itemId}
        place={entryPlace({ kind: threadKind(r.row), row: r.row })}
        icon={r.row.asks ? <AskIcon /> : <AtSignIcon />}
        title={r.row.latestText || 'A comment'}
        about={rowOn(r.row)}
        line={who}
        said={`${who} ${r.row.asks ? 'asks' : 'mentioned you'}`}
        when={when}
      />
    );
  }
  if (r.kind === 'action')
    return (
      <PlaceRow
        app={r.row.app}
        itemId={r.row.itemId}
        place={entryPlace({ kind: 'Action', row: r.row })}
        icon={<ActionIcon />}
        title={r.row.name || 'An action'}
        about={rowOn(r.row)}
        said="Action for you"
        when={when}
      />
    );
  if (r.kind === 'suggestion')
    return (
      <PlaceRow
        app={r.row.app}
        itemId={r.row.itemId}
        place={entryPlace({ kind: 'Suggestion', row: r.row })}
        icon={<CardIcon />}
        title={r.row.reason || 'A suggested edit'}
        about={r.row.itemTitle || 'Untitled'}
        line={`${r.row.agent} suggests an edit`}
        when={when}
      />
    );
  return (
    <PlaceRow
      app={r.row.app}
      itemId={r.row.itemId}
      icon={<InboxIcon />}
      title={`${r.row.requesterName ?? 'Someone'} asks for access`}
      about={r.row.itemTitle || 'Untitled'}
      when={when}
    />
  );
}

/** Due Soon: the reader's open cards due within a week or already past, the soonest first. */
export function DueSoonCard({ space }: { space: DashSpace }) {
  const { inbox, viewerId, inScope } = useExplorer();
  const now = useNow();
  const cards = useMemo(
    () => (now ? dueSoon(inbox.data?.actions, viewerId, space, inScope, now) : []),
    [inbox.data, viewerId, space, inScope, now],
  );
  return (
    <DashCard id="due" title="Due Soon" count={count(cards.length)} busy={inbox.loading}>
      <Body
        loading={inbox.loading && !inbox.data}
        failed={inbox.error && !inbox.data}
        failedWords="Couldn’t load your cards."
        empty={
          <CompactEmptyState
            icon={<CardIcon />}
            title="Nothing due this week"
            description="Cards assigned to you that fall due in the next seven days show up here."
          />
        }
      >
        {cards.length === 0
          ? null
          : cards.slice(0, SHOWN).map((c) => (
              <li key={`${c.itemId}:${c.actionId}`} className="min-w-0">
                <CardRow card={c} />
              </li>
            ))}
      </Body>
    </DashCard>
  );
}

/** Form Responses: forms with responses the reader hasn't seen, the newest first. */
export function FormsCard({ space }: { space: DashSpace }) {
  const { inbox, inScope } = useExplorer();
  const now = useNow();
  const forms = useMemo(
    () => formRows(inbox.data?.forms, space, inScope),
    [inbox.data, space, inScope],
  );
  return (
    <DashCard id="forms" title="Form Responses" count={count(forms.length)} busy={inbox.loading}>
      <Body
        loading={inbox.loading && !inbox.data}
        failed={inbox.error && !inbox.data}
        failedWords="Couldn’t load form responses."
        empty={
          <CompactEmptyState
            icon={<FormIcon />}
            title="No new responses"
            description="New responses to forms on your plans show up here."
          />
        }
      >
        {forms.length === 0
          ? null
          : forms
              .slice(0, SHOWN)
              .map((f) => (
                <PlaceRow
                  key={`${f.itemId}:${f.tabId}`}
                  app={f.app}
                  itemId={f.itemId}
                  place={entryPlace({ kind: 'FormResponses', row: f })}
                  icon={<FormIcon />}
                  title={f.heading || 'A form'}
                  line={metaLine(
                    f.unseen === 1 ? '1 new response' : `${f.unseen} new responses`,
                    f.itemTitle,
                  )}
                  when={now ? agoWords(f.latestAt, now) : ''}
                />
              ))}
      </Body>
    </DashCard>
  );
}

/** Automations: what the space's rules told the reader lately, the newest first. */
export function AutomationsCard({ space }: { space: DashSpace }) {
  const { inbox, inScope } = useExplorer();
  const now = useNow();
  const notices = useMemo(
    () => noticeRows(inbox.data?.notices, space, inScope),
    [inbox.data, space, inScope],
  );
  return (
    <DashCard
      id="automations"
      title="Automations"
      count={count(notices.length)}
      busy={inbox.loading}
    >
      <Body
        loading={inbox.loading && !inbox.data}
        failed={inbox.error && !inbox.data}
        failedWords="Couldn’t load what your rules said."
        empty={
          <CompactEmptyState
            icon={<ZapIcon />}
            title="Nothing from your rules"
            description="When an Automation notifies you, it shows up here."
          />
        }
      >
        {notices.length === 0
          ? null
          : notices
              .slice(0, SHOWN)
              .map((n) => (
                <PlaceRow
                  key={n.id}
                  app={n.app}
                  itemId={n.itemId}
                  icon={<ZapIcon />}
                  title={n.text}
                  line={metaLine(n.rule, n.itemTitle)}
                  when={now ? agoWords(n.at, now) : ''}
                />
              ))}
      </Body>
    </DashCard>
  );
}

/** Calls: the live calls on the space's work, then the calls the reader was invited to. */
export function CallsCard({
  space,
  live,
  loading,
  failed,
}: {
  space: DashSpace;
  /** The space's items with a live call (the Dashboard's read). */
  live: readonly { item: ShownItem; call: ItemPresence }[];
  loading: boolean;
  failed: boolean;
}) {
  const { inbox, inScope } = useExplorer();
  const now = useNow();
  const invites = useMemo(() => {
    const on = new Set(live.map((l) => l.item.id));
    return inviteRows(inbox.data?.calls, space, inScope).filter((c) => !on.has(c.itemId));
  }, [inbox.data, space, inScope, live]);
  const total = live.length + invites.filter((c) => c.live).length;
  return (
    <DashCard id="calls" title="Calls" count={count(total)} busy={loading}>
      <Body
        loading={loading}
        failed={failed}
        failedWords="Couldn’t load calls."
        empty={
          <CompactEmptyState
            icon={<VideoIcon />}
            title="No calls going on"
            description="Calls on this work, and the ones you’re invited to, show up here."
          />
        }
      >
        {live.length + invites.length === 0 ? null : (
          <>
            {live.slice(0, SHOWN).map((l) => (
              <ItemRow
                key={l.item.id}
                item={l.item}
                line={
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {l.call.people === 1 ? 'Live · 1 person' : `Live · ${l.call.people} people`}
                  </span>
                }
              />
            ))}
            {invites.slice(0, Math.max(0, SHOWN - live.length)).map((c) => (
              <InviteRow key={c.id} invite={c} now={now} />
            ))}
          </>
        )}
      </Body>
    </DashCard>
  );
}

function InviteRow({ invite: c, now }: { invite: InboxCallInvite; now: number }) {
  return (
    <PlaceRow
      app={c.app}
      itemId={c.itemId}
      icon={<VideoIcon />}
      title={c.itemTitle}
      line={metaLine(c.live ? 'Live now' : 'Ended', `${c.byName || 'Someone'} invited you`)}
      when={now ? agoWords(c.at, now) : ''}
    />
  );
}

/** Pinned: the reader's pins in this space, in their order. */
export function PinnedCard({
  pins,
  loading,
  failed,
}: {
  pins: readonly ShownItem[];
  loading: boolean;
  failed: boolean;
}) {
  const now = useNow();
  return (
    <DashCard id="pinned" title="Pinned" count={count(pins.length)} busy={loading}>
      <Body
        loading={loading}
        failed={failed}
        failedWords="Couldn’t load your pins."
        empty={
          <CompactEmptyState
            icon={<PinIcon />}
            title="Nothing pinned here"
            description="Pin a file from its ⋯ menu to keep it here."
          />
        }
      >
        {pins.length === 0
          ? null
          : pins
              .slice(0, SHOWN)
              .map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  line={now ? `Changed ${agoWords(item.updatedAt, now)}` : ''}
                />
              ))}
      </Body>
    </DashCard>
  );
}

/** Most Used: what the reader opened most here over the past two weeks. */
export function UsedCard({
  used,
  loading,
  failed,
}: {
  used: readonly { item: ShownItem; opens: number }[];
  loading: boolean;
  failed: boolean;
}) {
  return (
    <DashCard id="used" title="Most Used" busy={loading}>
      <Body
        loading={loading}
        failed={failed}
        failedWords="Couldn’t load what you use most."
        empty={
          <CompactEmptyState
            icon={<ItemIcon />}
            title="Nothing opened lately"
            description="What you open most here over two weeks shows up here."
          />
        }
      >
        {used.length === 0
          ? null
          : used
              .slice(0, SHOWN)
              .map((u) => (
                <ItemRow
                  key={u.item.id}
                  item={u.item}
                  line={
                    u.opens === 1
                      ? 'Opened once in two weeks'
                      : `Opened ${u.opens} times in two weeks`
                  }
                />
              ))}
      </Body>
    </DashCard>
  );
}
