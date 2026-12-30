'use client';

// The item's Meetings, a screen inside Tools (liveworkspace/docs/specs/004-index/item-calls.md "Meetings"; Work Tracker
// 1670, design A): the live call pinned on top with Join, then each meeting under its day, newest first, every row one
// button that opens the meeting in place (the band's back and Escape return, through ToolViewContext.nest). Start New
// Meeting sits in a sticky footer and does what Call in the top corner does: the same Start a Call popover, opening
// above it. An Editor deletes a meeting that is over from its details (Work Tracker 2060). It reads nothing of its own
// but the Spaces' names (one bounded read, for an account): the calls' store already holds the item's calls.
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { IndexError, ITEM_CALLS_READ_MAX, type ItemMeeting } from '@liveworkspace/index-client';
import { APP_ITEMS } from '@liveworkspace/sites';
import { initials } from '@liveworkspace/account-menu/initials';
import { presenceColourOf } from '@liveworkspace/settings/presence';
import {
  CompactEmptyState,
  SkeletonRows,
  ToolFooter,
  ToolFooterButton,
  lucideGlyph,
} from '@liveworkspace/ui';
import {
  lucideArrowUpRight,
  lucideBookOpen,
  lucideChevronRight,
  lucideSquareKanban,
  lucideUsers,
  lucideVideo,
} from '@liveworkspace/icons/lucide';
import { workbench } from '../../bindings';
import { useToast } from '../../hooks/ui/useToast';
import { IDENTITY_FILL, identityVars } from '../../lib/identity-fill';
import type { ToolViewContext } from '../chrome/ChromeToolsMenu';
import { listCallSpaces } from './call-spaces-read';
import { deleteMeeting, refreshItemCalls, useItemCalls } from './item-call-store';
import { joinCall } from './ItemCallButton';
import { MeetingDelete } from './MeetingDelete';
import {
  groupByDay,
  liveFor,
  meetingLength,
  meetingTime,
  meetingWhen,
  meetingWho,
  peopleWords,
} from './meeting-words';
import { preloadStartCallPopover } from './start-call-chunk';
import { useItemCallAction } from './useItemCallAction';

const PageGlyph = lucideGlyph(lucideBookOpen, 12);
const PlanGlyph = lucideGlyph(lucideSquareKanban, 12);
const BigPageGlyph = lucideGlyph(lucideBookOpen, 18);
const BigPlanGlyph = lucideGlyph(lucideSquareKanban, 18);
const SpaceGlyph = lucideGlyph(lucideVideo, 12);
const VideoGlyph = lucideGlyph(lucideVideo, 16);
const ChevronGlyph = lucideGlyph(lucideChevronRight, 16);
const OutGlyph = lucideGlyph(lucideArrowUpRight, 16);
const EmptyGlyph = lucideGlyph(lucideUsers, 18);

/** Rows drawn at a time: the next page joins as the list's foot nears the screen. */
export const MEETINGS_PAGE = 50;
/** How often a live call's "12 min" moves on. */
export const LIVE_TICK_MS = 30_000;
// Faces a stack shows before "+N".
const FACES = 4;

const SMALL_INK = 'text-slate-600 dark:text-slate-400';
const SECTION =
  'text-[11px] font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-400';

/** The Spaces' names, by id, from one read of the reader's Spaces (an account's alone); empty until it lands. */
function useSpaceNames(enabled: boolean): ReadonlyMap<string, string> {
  const [names, setNames] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    listCallSpaces().then(
      (items) => {
        if (!live) return;
        setNames(
          new Map(
            items
              .filter((item) => item.app === 'livehuddle' && item.trashedAt === null)
              .map((item) => [item.id, item.title.trim() || 'Untitled Space']),
          ),
        );
      },
      // No names, then: each row simply shows no Space.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  return names;
}

/** The clock, moved on every LIVE_TICK_MS while `ticking`. */
function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), LIVE_TICK_MS);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

/** A stack of initials, each on its person's colour, the last "+N". */
function Faces({ names, ring }: { names: readonly string[]; ring: string }) {
  if (names.length === 0) return null;
  const shown = names.slice(0, FACES);
  const more = names.length - shown.length;
  const disc = `flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ring-2 ${ring}`;
  return (
    <span aria-hidden className="flex shrink-0 -space-x-0.5" data-meeting-faces="">
      {shown.map((name, i) => (
        <span
          key={`${name}-${i}`}
          className={`${disc} ${IDENTITY_FILL}`}
          style={identityVars(presenceColourOf(name, null))}
        >
          <span className="text-optical-centre">{initials(name)}</span>
        </span>
      ))}
      {more > 0 ? (
        <span
          className={`${disc} bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200`}
        >
          <span className="text-optical-centre">+{more}</span>
        </span>
      ) : null}
    </span>
  );
}

// A small mark on a row: what the meeting kept (Summary, Actions).
function Mark({ icon, children }: { icon: ReactNode; children: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
      {icon}
      {children}
    </span>
  );
}

// The call on now, pinned over the list.
function LiveCard({
  meeting,
  space,
  now,
  onJoin,
}: {
  meeting: ItemMeeting;
  space: string | null;
  now: number;
  onJoin: () => void;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      data-meetings-live=""
      className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800/70 dark:bg-emerald-950/40"
    >
      <div className="flex items-center gap-2">
        <span aria-hidden className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping [animation-iteration-count:3]!" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
        <h3
          id={titleId}
          className="text-xs font-semibold text-emerald-800 tabular-nums dark:text-emerald-200"
        >
          Live now · {liveFor(meeting.startedAt, now)}
        </h3>
        {space ? (
          <span className="ml-auto inline-flex min-w-0 items-center gap-1 text-xs text-emerald-800 dark:text-emerald-200">
            <SpaceGlyph />
            <bdi className="truncate">{space}</bdi>
          </span>
        ) : null}
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <Faces names={meeting.names} ring="ring-emerald-50 dark:ring-emerald-950" />
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-900 dark:text-white">
          {meeting.names.length ? meetingWho(meeting.names) : 'Nobody has joined yet'}
        </span>
        <button
          type="button"
          onClick={onJoin}
          data-meetings-join=""
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-[13px] font-semibold text-white transition-colors duration-micro hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:focus-visible:outline-emerald-400"
        >
          <SpaceGlyph />
          Join
        </button>
      </div>
    </section>
  );
}

// One meeting in the list: one button that opens it.
function MeetingRow({
  meeting,
  space,
  onOpen,
}: {
  meeting: ItemMeeting;
  space: string | null;
  onOpen: () => void;
}) {
  const length = meetingLength(meeting);
  return (
    <li>
      <button
        type="button"
        data-meeting-row={meeting.id}
        onClick={onOpen}
        className="group grid w-full cursor-pointer grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-micro hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:focus-visible:outline-brand-400 dark:active:bg-slate-800"
      >
        <span className="flex flex-col whitespace-nowrap tabular-nums">
          <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
            {meetingTime(meeting.startedAt)}
          </span>
          <span className={`text-[11px] ${SMALL_INK}`}>{length ?? 'Ended'}</span>
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-2">
            <Faces names={meeting.names} ring="ring-white dark:ring-slate-900" />
            <span className="truncate text-[13px] font-medium text-slate-900 dark:text-slate-100">
              {meetingWho(meeting.names)}
            </span>
          </span>
          {space || meeting.summary || meeting.plan || meeting.you ? (
            <span
              className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] ${SMALL_INK}`}
            >
              {space ? (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                  <SpaceGlyph />
                  <bdi className="truncate">{space}</bdi>
                </span>
              ) : null}
              {meeting.summary ? <Mark icon={<PageGlyph />}>Summary</Mark> : null}
              {meeting.plan ? <Mark icon={<PlanGlyph />}>Actions</Mark> : null}
              {meeting.you ? <span>You started it</span> : null}
            </span>
          ) : null}
        </span>
        <span
          aria-hidden
          className="flex text-slate-400 transition-transform duration-micro group-hover:translate-x-0.5 group-hover:text-slate-600 motion-reduce:transition-none dark:text-slate-400 dark:group-hover:text-slate-300"
        >
          <ChevronGlyph />
        </span>
      </button>
    </li>
  );
}

// A card in From this meeting: the summary page or the plan, opened in a new tab.
function KeptCard({
  href,
  icon,
  title,
  kind,
  onOpen,
  data,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  kind: string;
  onOpen?: () => void;
  data: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
      data-meeting-kept={data}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 transition-colors duration-micro hover:border-brand-300 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60 dark:hover:bg-brand-950/30 dark:focus-visible:outline-brand-400"
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <bdi className="truncate text-[13px] font-medium text-slate-900 dark:text-white">
          {title}
        </bdi>
        <span className={`text-[11px] ${SMALL_INK}`}>{kind}</span>
      </span>
      <span
        aria-hidden
        className="flex text-slate-400 transition-colors duration-micro group-hover:text-brand-700 dark:text-slate-400 dark:group-hover:text-brand-300"
      >
        <OutGlyph />
      </span>
    </a>
  );
}

// One fact of a meeting: Length, People, Space.
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
      <dt className={`text-[11px] font-medium ${SMALL_INK}`}>{label}</dt>
      <dd className="truncate text-[13px] font-semibold text-slate-900 tabular-nums dark:text-white">
        {children}
      </dd>
    </div>
  );
}

// A meeting opened from the list (A2): its facts, what it kept, and who came.
function MeetingDetail({
  meeting,
  space,
  now,
}: {
  meeting: ItemMeeting;
  space: string | null;
  now: number;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const keptId = useId();
  const cameId = useId();
  // Focus on its heading as it opens, so a screen reader hears which meeting this is.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  const length = meeting.live ? liveFor(meeting.startedAt, now) : meetingLength(meeting);
  return (
    <div
      data-meeting-detail={meeting.id}
      className="flex animate-view-forward flex-col gap-5 px-4 pt-2 pb-5"
    >
      <div className="flex flex-col gap-1">
        <h3
          ref={heading}
          tabIndex={-1}
          className="text-base font-semibold text-slate-900 outline-none dark:text-white"
        >
          {meetingWhen(meeting.startedAt, now)}
        </h3>
        <p className={`flex items-center gap-2 text-xs ${SMALL_INK}`}>
          {meeting.live ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
              <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
              Live now
            </span>
          ) : null}
          {meeting.you ? <span>You started it</span> : null}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-2">
        <Fact label="Length">{length ?? 'Ended'}</Fact>
        <Fact label="People">{peopleWords(meeting.names.length)}</Fact>
        <Fact label="Space">{space ? <bdi>{space}</bdi> : 'None'}</Fact>
      </dl>
      <section aria-labelledby={keptId} className="flex flex-col gap-2">
        <h4 id={keptId} className={SECTION}>
          From this meeting
        </h4>
        {meeting.summary || meeting.plan ? (
          <div className="flex flex-col gap-2">
            {meeting.summary ? (
              <KeptCard
                data="summary"
                href={meeting.summary.link}
                icon={<BigPageGlyph />}
                title={meeting.summary.title || 'Summary'}
                kind="Summary page"
                onOpen={() => workbench.track('UI', 'Opened', 'MeetingSummary')}
              />
            ) : null}
            {meeting.plan ? (
              <KeptCard
                data="plan"
                href={meeting.plan.link}
                icon={<BigPlanGlyph />}
                title={meeting.plan.title || 'Plan'}
                kind="Its actions, in this plan"
              />
            ) : null}
          </div>
        ) : (
          <p className={`text-xs ${SMALL_INK}`}>Nothing was saved from this meeting.</p>
        )}
      </section>
      <section aria-labelledby={cameId} className="flex flex-col gap-2">
        <h4 id={cameId} className={SECTION}>
          Who came
        </h4>
        {meeting.names.length ? (
          <ul className="flex flex-col gap-1.5">
            {meeting.names.map((name, i) => (
              <li key={`${name}-${i}`} className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${IDENTITY_FILL}`}
                  style={identityVars(presenceColourOf(name, null))}
                >
                  <span className="text-optical-centre">{initials(name)}</span>
                </span>
                <bdi className="truncate text-[13px] text-slate-900 dark:text-slate-100">
                  {name}
                </bdi>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`text-xs ${SMALL_INK}`}>Nobody joined.</p>
        )}
      </section>
    </div>
  );
}

// The sticky footer (A3): Start New Meeting, doing what Call in the top corner does; Join Call while one is on.
function StartFooter({ sheet }: { sheet: boolean }) {
  const action = useItemCallAction();
  const ref = useRef<HTMLButtonElement>(null);
  if (!action) return null;
  const tall = sheet ? 'h-[50px] text-[15px]' : 'h-10';
  return (
    <ToolFooter className={sheet ? 'pb-[max(0.5rem,env(safe-area-inset-bottom))]' : ''}>
      {action.kind === 'join' ? (
        <ToolFooterButton data-meetings-start="join" className={tall} onClick={action.run}>
          <VideoGlyph aria-hidden />
          Join Call
        </ToolFooterButton>
      ) : (
        <ToolFooterButton
          ref={ref}
          data-meetings-start="start"
          className={tall}
          busy={action.starting}
          aria-haspopup="dialog"
          aria-expanded={action.open}
          onPointerEnter={preloadStartCallPopover}
          onFocus={preloadStartCallPopover}
          onClick={() => action.run(ref.current)}
        >
          {action.starting ? null : <VideoGlyph aria-hidden />}
          {action.starting ? 'Starting' : 'Start New Meeting'}
        </ToolFooterButton>
      )}
      <p className={`text-center text-[11px] ${SMALL_INK}`}>
        {action.kind === 'join'
          ? `${peopleWords(action.live.people)} in it now. It opens in a new tab.`
          : 'Choose a Space or a Meeting, then it opens in a new tab.'}
      </p>
    </ToolFooter>
  );
}

export function MeetingsScreen({ ctx }: { ctx: ToolViewContext }) {
  const { source, read } = useItemCalls();
  const { nest, sheet } = ctx;
  const meetings = read?.meetings ?? null;
  const live = meetings?.find((m) => m.live) ?? null;
  const past = useMemo(() => (meetings ?? []).filter((m) => !m.live), [meetings]);
  const now = useNow(!!live);
  const names = useSpaceNames(!!source?.canStart);
  const spaceOf = (m: ItemMeeting) => (m.spaceId ? (names.get(m.spaceId) ?? null) : null);
  // Where the browser has no IntersectionObserver to say the foot is near, every page at once.
  const [limit, setLimit] = useState(() =>
    typeof IntersectionObserver === 'undefined' ? Infinity : MEETINGS_PAGE,
  );
  const groups = useMemo(() => groupByDay(past.slice(0, limit), now), [past, limit, now]);
  const more = past.length > limit;
  const scroller = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  // The meeting open in place, and the row to put focus back on (and the list's scroll) once the list shows again.
  const [openId, setOpenId] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const kept = useRef(0);
  const opened = openId ? ((meetings ?? []).find((m) => m.id === openId) ?? null) : null;

  useEffect(() => {
    workbench.track('UI', 'Opened', 'Meetings');
  }, []);

  // A meeting open is a level of Tools' own: its back button and Escape come back here.
  useEffect(() => {
    if (!opened) return;
    nest({
      back: () => {
        setReturnTo(opened.id);
        setOpenId(null);
      },
    });
    return () => nest(null);
  }, [opened, nest]);

  // The open meeting left the calls: deleted, here or by somebody else (item-calls.md "Deleting a meeting"), or, in a
  // full read, pushed past its cap by newer ones. Back to the list either way, never a meeting that isn't there.
  const toast = useToast();
  const removing = useRef(new Set<string>());
  // The open meeting as last read, and the row to land on should it go: the one after it, else the one before.
  const last = useRef<{ meeting: ItemMeeting; beside: string } | null>(null);
  useEffect(() => {
    if (opened) {
      const at = past.findIndex((m) => m.id === opened.id);
      last.current = { meeting: opened, beside: (past[at + 1] ?? past[at - 1])?.id ?? '' };
      return;
    }
    const left = last.current;
    last.current = null;
    if (!openId || !left || meetings === null) return;
    // The keyboard was in what went: it lands beside where the meeting was. Anywhere else, it stays there.
    setReturnTo(document.activeElement === document.body ? left.beside : null);
    setOpenId(null);
    const aged =
      meetings.length >= ITEM_CALLS_READ_MAX &&
      left.meeting.startedAt < meetings[meetings.length - 1]!.startedAt;
    if (!aged && !removing.current.has(left.meeting.id)) toast.info('That meeting was deleted');
  }, [opened, openId, meetings, past, toast]);

  // A meeting opens at its top; back on the list, where it was scrolled to, focus on the row that was open.
  useLayoutEffect(() => {
    if (openId && scroller.current) scroller.current.scrollTop = 0;
    if (openId || returnTo === null) return;
    if (scroller.current) scroller.current.scrollTop = kept.current;
    // No row to land on (the last meeting was deleted): the list itself.
    const row = scroller.current?.querySelector<HTMLElement>(
      `[data-meeting-row="${CSS.escape(returnTo)}"]`,
    );
    (row ?? scroller.current)?.focus({ preventScroll: true });
  }, [openId, returnTo]);

  // The next page joins as the list's foot comes near.
  useEffect(() => {
    const at = foot.current;
    if (!more || !at) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setLimit((n) => n + MEETINGS_PAGE);
      },
      { root: scroller.current, rootMargin: '400px' },
    );
    observer.observe(at);
    return () => observer.disconnect();
    // `openId`: the foot is drawn again once a meeting closes.
  }, [more, limit, openId]);

  const open = (m: ItemMeeting) => {
    kept.current = scroller.current?.scrollTop ?? 0;
    setReturnTo(null);
    setOpenId(m.id);
  };
  const join = (m: ItemMeeting) => {
    if (!source) return;
    workbench.track('UI', 'Opened', 'ItemCall');
    joinCall(source, m);
  };

  const remove = async (m: ItemMeeting) => {
    removing.current.add(m.id);
    try {
      await deleteMeeting(m.id);
      workbench.track('UI', 'Deleted', 'Meeting');
      toast.success('Meeting deleted');
    } catch (err) {
      removing.current.delete(m.id);
      workbench.track('UI', 'Refused', 'MeetingDelete');
      const live = err instanceof IndexError && err.code === 'meeting_live';
      toast.error(
        live
          ? 'The meeting is live again, so it wasn’t deleted.'
          : 'The meeting couldn’t be deleted. Try again in a moment.',
      );
      // It is on again, or this reader may no longer delete it: show it as it stands.
      void refreshItemCalls();
    }
  };

  let body: ReactNode;
  if (opened)
    body = <MeetingDetail key={opened.id} meeting={opened} space={spaceOf(opened)} now={now} />;
  else if (meetings === null)
    body = <SkeletonRows label="Loading meetings" rows={4} lead="disc" className="px-4 pt-3" />;
  else if (meetings.length === 0)
    body = (
      <CompactEmptyState
        className="min-h-56 flex-1"
        icon={<EmptyGlyph />}
        title="No meetings yet"
        description={
          source?.canStart
            ? 'Start one below. Its summary and actions show here.'
            : 'Calls about it show here, with their summaries.'
        }
      />
    );
  else
    body = (
      <div className={`flex flex-col gap-4 px-2 pb-3 ${returnTo ? 'animate-view-back' : ''}`}>
        {live ? (
          <div className="px-1">
            <LiveCard meeting={live} space={spaceOf(live)} now={now} onJoin={() => join(live)} />
          </div>
        ) : null}
        {groups.map((g) => (
          <section key={g.day} aria-label={g.day} data-meetings-day={g.day}>
            <h3
              aria-hidden
              className={`sticky top-0 z-[1] bg-white/95 px-2.5 pt-1 pb-1.5 backdrop-blur-sm dark:bg-slate-900/95 ${SECTION}`}
            >
              {g.day}
            </h3>
            <ul className="flex flex-col">
              {g.meetings.map((m) => (
                <MeetingRow key={m.id} meeting={m} space={spaceOf(m)} onOpen={() => open(m)} />
              ))}
            </ul>
          </section>
        ))}
        {more ? <div ref={foot} aria-hidden data-meetings-more="" className="h-px" /> : null}
      </div>
    );

  return (
    <div data-meetings="" className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        role="group"
        aria-label="Meetings"
        tabIndex={-1}
        data-meetings-list=""
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain outline-none"
      >
        {body}
      </div>
      {opened ? (
        <DetailFooter
          key={opened.id}
          meeting={opened}
          sheet={sheet}
          noun={source ? APP_ITEMS[source.app].noun.toLowerCase() : 'item'}
          canDelete={read?.canDelete === true}
          onJoin={() => join(opened)}
          onDelete={() => remove(opened)}
        />
      ) : (
        <StartFooter sheet={sheet} />
      )}
    </div>
  );
}

// A meeting's foot: Join while it is live; once over, Open the Space while it still holds a link to it, and Delete
// Meeting beside it for an Editor (under it where the two don't fit side by side).
function DetailFooter({
  meeting,
  sheet,
  noun,
  canDelete,
  onJoin,
  onDelete,
}: {
  meeting: ItemMeeting;
  sheet: boolean;
  noun: string;
  canDelete: boolean;
  onJoin: () => void;
  onDelete: () => Promise<void>;
}) {
  const deletes = canDelete && !meeting.live;
  if (!meeting.link && !deletes) return null;
  const tall = sheet ? 'h-[50px] text-[15px]' : 'h-10';
  return (
    <ToolFooter className={sheet ? 'pb-[max(0.5rem,env(safe-area-inset-bottom))]' : ''}>
      {meeting.live ? (
        <ToolFooterButton data-meeting-join="" className={tall} onClick={onJoin}>
          <VideoGlyph aria-hidden />
          Join
        </ToolFooterButton>
      ) : (
        <div className="flex flex-wrap gap-2">
          {meeting.link ? (
            <a
              href={meeting.link}
              target="_blank"
              rel="noopener noreferrer"
              data-meeting-space=""
              className={`flex flex-[1_1_10rem] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-brand-500/60 dark:hover:text-brand-300 ${tall}`}
            >
              <VideoGlyph aria-hidden />
              Open the Space
            </a>
          ) : null}
          {deletes ? (
            <MeetingDelete
              meeting={meeting}
              noun={noun}
              className={`flex-[1_1_10rem] whitespace-nowrap ${tall}`}
              onDelete={onDelete}
            />
          ) : null}
        </div>
      )}
    </ToolFooter>
  );
}
