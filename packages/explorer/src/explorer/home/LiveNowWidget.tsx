'use client';

// Live Now on Home's dashboard (one-explorer.md "The movable widgets"): items in the person's spaces edited in the
// past hour, each with who is in its call now (Join opens the call) or who edited it last and when (an agent for its person: "Claude Code for you"). Narrow, a list; wide, two columns. What Continue and Pinned show is left out (Live Now claims before the other widgets), so the
// line says so when nothing else is live.

import { memo, type ReactNode } from 'react';
import { HoverCard } from '@liveworkspace/ui';
import { useNow } from '../../time';
import { FOCUS_RING, MUTED, SKELETON } from '../../ui/classes';
import { DashEmpty } from './DashEmpty';
import { DashPanel } from './DashPanel';
import {
  AiMark,
  Faces,
  HomeItemMenu,
  HomeItemName,
  HomePreview,
  ItemLine,
  LivePulse,
  NameLead,
  callWords,
  editorWords,
  minutesAgo,
  useHomeItem,
} from './HomeItem';
import { JoinIcon } from './home-icons';
import type { Look } from './RecentWidget';
import { liveBodyHeight } from './rows';
import type { ShownLive } from './useHomeDash';

export function LiveNowWidget({
  live,
  loading,
  look,
  showApp,
  viewerId,
  editBar,
  steady = false,
  twoLine = false,
  className = '',
}: {
  live: readonly ShownLive[];
  loading: boolean;
  look: Look;
  showApp: boolean;
  viewerId: string | null;
  editBar?: ReactNode;
  /** The desktop side column: each row's who-line wraps to two lines, every row the same height. */
  twoLine?: boolean;
  /** Beside Recent: keep the full list's height whatever is left (rows.ts). */
  steady?: boolean;
  className?: string;
}) {
  const wide = look === 'wide';
  return (
    <DashPanel
      id="live-now"
      title="Live Now"
      icon={<LivePulse className="!size-2 [&>span]:!size-2" />}
      count={loading || live.length === 0 ? null : String(live.length)}
      busy={loading}
      editBar={editBar}
      minBody={steady ? liveBodyHeight(look, twoLine) : undefined}
      className={className}
      aside={<span className={`text-[12.5px] font-semibold ${MUTED}`}>Past Hour</span>}
    >
      {loading ? (
        <div aria-hidden className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {Array.from({ length: wide ? 4 : 3 }, (_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-3 p-2">
              <div className={`h-10 w-14 shrink-0 rounded-lg ${SKELETON}`} />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className={`h-3.5 w-3/4 ${SKELETON}`} />
                <div className={`h-2.5 w-1/2 ${SKELETON}`} />
              </div>
            </div>
          ))}
        </div>
      ) : live.length === 0 ? (
        <DashEmpty kind="live" title="All quiet right now">
          Nothing else was edited in your spaces in the past hour.
        </DashEmpty>
      ) : (
        <ul className={`grid gap-1 ${wide ? 'grid-cols-2' : ''}`}>
          {live.map((l) => (
            <li key={l.item.id} className="min-w-0">
              <LiveRow live={l} showApp={showApp} viewerId={viewerId} twoLine={twoLine} />
            </li>
          ))}
        </ul>
      )}
    </DashPanel>
  );
}

const LiveRow = memo(function LiveRow({
  live,
  showApp,
  viewerId,
  twoLine,
}: {
  live: ShownLive;
  showApp: boolean;
  viewerId: string | null;
  twoLine: boolean;
}) {
  const { item, call, editor, editedAt } = live;
  const handle = useHomeItem(item);
  const { Link, bits, title } = handle;
  const now = useNow();
  // An agent's edit names the agent and whose token it wrote with, as History does ("Claude Code for you").
  const named = editor ? editorWords(editor, viewerId) : null;
  const who = call
    ? `${callWords(call)} in the call`
    : named
      ? `${named.who} edited ${now ? minutesAgo(editedAt, now) : ''}`
      : `Edited ${now ? minutesAgo(editedAt, now) : ''}`;
  const place = bits.place?.label;
  const line = place ? `${who} · ${place}` : who;
  return (
    <div
      data-item-card={item.id}
      data-live-row=""
      className="group relative min-w-0"
      onContextMenu={handle.menu.onContextMenu}
      {...handle.drag}
    >
      <Link
        href={bits.href}
        aria-label={title}
        className={`flex ${twoLine ? 'min-h-[72px]' : 'min-h-14'} min-w-0 items-center gap-3 rounded-[14px] p-2 ${call?.link ? 'pr-28' : 'pr-16'} transition duration-micro hover:bg-slate-100 dark:hover:bg-slate-700/50 ${FOCUS_RING}`}
      >
        <span className="h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-100 dark:border-slate-700">
          <HomePreview item={item} className="h-full w-full" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <NameLead item={item} showApp={showApp} />
            <HomeItemName
              handle={handle}
              item={item}
              className="text-sm font-semibold leading-5 text-[#17153a] dark:text-slate-100"
            />
            <AiMark item={item} />
          </span>
          {/* The full line on hover, where even two lines may cut it. */}
          <HoverCard title={title} description={line} block className="min-w-0">
            <span data-live-line="" className="block w-full min-w-0">
              <ItemLine twoLines={twoLine}>
                {call ? (
                  <span className="font-semibold text-red-600 dark:text-red-400">● </span>
                ) : null}
                {line}
              </ItemLine>
            </span>
          </HoverCard>
        </span>
      </Link>
      <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {call?.link ? (
          <a
            href={call.link}
            target="_blank"
            rel="noopener"
            aria-label={`Join the call about ${title}`}
            className={`inline-flex h-7 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[12px] font-bold text-white shadow-sm transition duration-micro hover:bg-red-700 ${FOCUS_RING}`}
          >
            <JoinIcon size={13} />
            Join
          </a>
        ) : (
          <Faces names={call ? call.names : named?.face ? [named.face] : []} />
        )}
        <HomeItemMenu handle={handle} item={item} />
      </span>
    </div>
  );
});
