'use client';

import { formatTimerClock, timerDone, timerDisplayMs, type TabTimer } from '@livediagram/document';
import { HoverCard, SOLID_BRAND_DARK } from '@livediagram/ui';
import { PollMenuIcon, TimerMenuIcon, VoteMenuIcon } from '@/components/palette/context-menu-icons';
import { timerFillStyle } from '@/components/chrome/timer-pill';
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useMemo } from 'react';
import { ClusterPopoverSegment } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { usePublishToolsItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { CORNER_ORDER } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { usePublishRunningSessionTools } from '@liveworkspace/workbench/components/chrome/running-tools';
import {
  toolViewSlot,
  useToolViewOpen,
} from '@liveworkspace/workbench/components/chrome/tool-view-portal';

// The session tools (docs/specs/012-collaboration/session-tools.md "The Session strip"): Timer, Vote and Poll, tools in
// the footer's Tools, pinned by default to the bottom-right bar in Workshop, so they sit in one strip left of Layers as
// before, and offered unpinned in Diagram (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Pinning a tool"). Each
// opens its tool inside Tools, set-up while idle and the live tool while it runs. An editor always has
// the three; a view-role visitor, who cannot start anything, gets only the ones running. The Timer
// shows its clock while a timer runs, so the time reads without opening anything, and the Vote
// carries your dots left while casting is open (the number the vote banner used to float over the
// canvas), then an amber dot while the results are walked through.

export type SessionSegment = 'session-timer' | 'session-vote' | 'session-poll';

// Which tools a mode offers (docs/specs/012-collaboration/session-tools.md "The Session strip"): all three, pinned by
// default, in Workshop (docs/specs/012-collaboration/workshop-mode.md) and on an event-storming board, a workshop that is
// always Diagram and cannot switch; all three in Diagram, unpinned until the person pins them (Work Tracker 1843); none
// in Draw, even while a tool runs.
export type SessionStripTools = {
  timer: boolean;
  vote: boolean;
  poll: boolean;
  /** They start pinned to the bottom-right bar (Workshop's strip); else they wait in Tools (Diagram). */
  pinned: boolean;
};

export function sessionStripTools(
  mode: string | undefined,
  esBoard = false,
): SessionStripTools | null {
  if (mode === 'workshop' || esBoard) return { timer: true, vote: true, poll: true, pinned: true };
  if (mode === 'diagram') return { timer: true, vote: true, poll: true, pinned: false };
  return null;
}

// An embed (docs/specs/013-workspace/embeds.md) has no Session strip: its visitors read the document and
// cannot run or join a session there, so the Timer, Vote and Poll buttons would only open nothing. The
// editor host hands the canvas chrome its session tools through this, so an embed gets none.
export function sessionToolsForSurface<T>(tools: T, embedMode: boolean): T | undefined {
  return embedMode ? undefined : tools;
}

// Whether this strip offers its idle tools, to start one: an editor's. The one rule both the strip's buttons
// and its popovers' closing read, so they never disagree about what is there.
export function stripCanStart(readOnly: boolean): boolean {
  return !readOnly;
}

// Has the button under an open strip popover gone? Then the popover closes rather than float with nothing
// under it: the mode offers no strip or not that tool (a mode switch), or the strip shows only running tools
// (a view-role visitor's) and that tool's activity has ended. `running.poll`
// is a poll whose results are ours to see, which is when its button shows.
export function stripSegmentGone({
  segment,
  tools,
  readOnly,
  running,
}: {
  segment: SessionSegment | null;
  /** The strip's tools, or null when it has none (or no session to run them). */
  tools: SessionStripTools | null;
  readOnly: boolean;
  running: { timer: boolean; vote: boolean; poll: boolean };
}): boolean {
  if (segment === null) return false;
  if (!tools) return true;
  if (segment === 'session-poll' && !tools.poll) return true;
  if (segment === 'session-timer' && !tools.timer) return true;
  if (stripCanStart(readOnly)) return false;
  if (segment === 'session-timer') return !running.timer;
  if (segment === 'session-vote') return !running.vote;
  return !running.poll;
}

type Toggle = (button: HTMLElement) => void;

const ICON_SIZE = 18;
const PRESSED = 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100';
const DIVIDED = 'border-l border-slate-100 dark:border-slate-800';

/** What the session tools are worked out from: the tab's running tools, who is looking, and the tool open in Tools. */
export type SessionToolsState = {
  timer: TabTimer | null;
  voteRunning: boolean;
  // Your dots left while casting is open and you can cast; null otherwise.
  voteDotsLeft?: number | null;
  // The results walkthrough is running.
  voteReviewing?: boolean;
  // The Vote button, so the walkthrough can open Tools at Vote from it.
  voteButtonRef?: React.Ref<HTMLButtonElement>;
  // A poll is running and its results are ours to see (docs/specs/012-collaboration/live-poll.md).
  pollRunning: boolean;
  // An editor: the idle tools are offered too, to start one.
  canStart: boolean;
  // The mode has a Timer button.
  offersTimer?: boolean;
  // The mode has a Poll button.
  offersPoll?: boolean;
  // The tools start pinned to the bottom-right bar (Workshop); false where they wait in Tools (Diagram).
  pinnedByDefault?: boolean;
  // Which of the tools Tools is open at, if any (its pinned button shows pressed).
  open: SessionSegment | null;
};

// The tools' place in Tools and the pinned bar (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Defaults and
// what stays fixed"): pinned by default where the Session strip showed (not in Diagram), kept in Zen as it was.
const SESSION_TOOL = {
  group: 'collaborate',
  keepInZen: true,
  cornerOrder: CORNER_ORDER.session,
} as const;

/** The session tools Tools offers here (docs/specs/012-collaboration/session-tools.md "The Session strip"): an editor
 *  always has the three the mode offers; a view-role visitor only those running. Each draws its own pinned button (the
 *  Timer's clock, the Vote's dots or live dot, the Poll's live dot), and opens inside Tools, hung from the button pressed. */
export function sessionToolItems(p: SessionToolsState): ChromeToolsItem[] {
  const {
    timer,
    voteRunning,
    voteDotsLeft = null,
    voteReviewing = false,
    pollRunning,
    canStart,
  } = p;
  const showTimer = (p.offersTimer ?? true) && (canStart || !!timer);
  const showVote = canStart || voteRunning;
  const showPoll = (p.offersPoll ?? true) && (canStart || pollRunning);
  const tool = { ...SESSION_TOOL, pinnedByDefault: p.pinnedByDefault ?? true };
  const items: ChromeToolsItem[] = [];
  if (showTimer) {
    items.push({
      ...tool,
      id: 'session-timer',
      label: 'Timer',
      description: 'Start a countdown or a stopwatch everyone on this tab can see.',
      icon: <TimerMenuIcon size={ICON_SIZE} />,
      // Inside Tools, as every tool opens (session-tools.md "The Session strip"): the editor draws its pane there.
      onSelect: NOOP,
      view: toolViewSlot('session-timer'),
      active: p.open === 'session-timer',
      pinnedButton: ({ divided, onPress }) =>
        timer ? (
          <TimerClockSegment
            timer={timer}
            divided={divided}
            open={p.open === 'session-timer'}
            onToggle={onPress}
          />
        ) : (
          <ClusterPopoverSegment
            divided={divided}
            label="Open Timer"
            name="Timer"
            hoverTitle="Timer"
            hoverDescription="Start a countdown or a stopwatch everyone on this tab can see."
            icon={<TimerMenuIcon size={ICON_SIZE} />}
            popoverOpen={p.open === 'session-timer'}
            onTogglePopover={onPress}
          />
        ),
    });
  }
  if (showVote) {
    const description = voteRunning
      ? 'The vote on this tab: who has voted, then the results.'
      : 'Run a dot vote on this tab.';
    items.push({
      ...tool,
      id: 'session-vote',
      label: 'Vote',
      description,
      icon: <VoteMenuIcon size={ICON_SIZE} />,
      onSelect: NOOP,
      view: toolViewSlot('session-vote'),
      // A running vote stays up while dots are cast on the canvas: only its close or Escape shuts it.
      ...(voteRunning ? { keepOpen: true } : {}),
      active: p.open === 'session-vote',
      pinnedButton: ({ divided, onPress }) => (
        <ClusterPopoverSegment
          divided={divided}
          label={
            voteDotsLeft !== null
              ? `Open Vote (${voteDotsLeft} ${voteDotsLeft === 1 ? 'dot' : 'dots'} left)`
              : voteRunning
                ? 'Open Vote'
                : 'Start a Vote'
          }
          name="Vote"
          hoverTitle="Vote"
          hoverDescription={description}
          icon={
            voteDotsLeft !== null ? (
              <CountBadge count={voteDotsLeft} icon={<VoteMenuIcon size={ICON_SIZE} />} />
            ) : (
              <LiveBadge
                live={voteRunning}
                tone={voteReviewing ? 'amber' : 'emerald'}
                icon={<VoteMenuIcon size={ICON_SIZE} />}
              />
            )
          }
          popoverOpen={p.open === 'session-vote'}
          onTogglePopover={onPress}
          {...(p.voteButtonRef ? { buttonRef: p.voteButtonRef } : {})}
        />
      ),
    });
  }
  if (showPoll) {
    const description = pollRunning
      ? 'The answers to the poll running now.'
      : 'Ask everyone here a question.';
    items.push({
      ...tool,
      id: 'session-poll',
      label: 'Poll',
      description,
      icon: <PollMenuIcon size={ICON_SIZE} />,
      onSelect: NOOP,
      view: toolViewSlot('session-poll'),
      // A running poll stays up while answers come in.
      ...(pollRunning ? { keepOpen: true } : {}),
      active: p.open === 'session-poll',
      pinnedButton: ({ divided, onPress }) => (
        <ClusterPopoverSegment
          divided={divided}
          label={pollRunning ? 'Open Poll' : 'Start a Poll'}
          name="Poll"
          hoverTitle="Poll"
          hoverDescription={description}
          icon={<LiveBadge live={pollRunning} icon={<PollMenuIcon size={ICON_SIZE} />} />}
          popoverOpen={p.open === 'session-poll'}
          onTogglePopover={onPress}
        />
      ),
    });
  }
  return items;
}

/** Puts the session tools in Tools (and so the pinned bar) while the caller is mounted with them offered. */
export function usePublishSessionTools(state: Omit<SessionToolsState, 'open'> | null): void {
  // Which tool Tools is open at, for its pinned button's pressed state.
  const timerOpen = useToolViewOpen('session-timer');
  const voteOpen = useToolViewOpen('session-vote');
  const pollOpen = useToolViewOpen('session-poll');
  const open: SessionSegment | null = timerOpen
    ? 'session-timer'
    : voteOpen
      ? 'session-vote'
      : pollOpen
        ? 'session-poll'
        : null;
  const on = !!state;
  const {
    timer = null,
    voteRunning = false,
    voteDotsLeft = null,
    voteReviewing = false,
  } = state ?? {};
  const { voteButtonRef, pollRunning = false, canStart = false } = state ?? {};
  const { offersTimer = true, offersPoll = true, pinnedByDefault = true } = state ?? {};
  const items = useMemo(
    () =>
      on
        ? sessionToolItems({
            timer,
            voteRunning,
            voteDotsLeft,
            voteReviewing,
            voteButtonRef,
            pollRunning,
            canStart,
            offersTimer,
            offersPoll,
            pinnedByDefault,
            open,
          })
        : NO_TOOLS,
    [
      on,
      timer,
      voteRunning,
      voteDotsLeft,
      voteReviewing,
      voteButtonRef,
      pollRunning,
      canStart,
      offersTimer,
      offersPoll,
      pinnedByDefault,
      open,
    ],
  );
  usePublishToolsItems('session-tools', items);
  // A running tool shows in the pinned bar until it ends, pinned or not, for everyone on the tab
  // (liveworkspace/docs/specs/004-index/footer-tools-menu.md "A running tool shows until it ends").
  usePublishRunningSessionTools(
    on
      ? {
          timer: offersTimer ? timer : null,
          vote: voteRunning,
          poll: offersPoll && pollRunning,
        }
      : null,
  );
}

const NO_TOOLS: ChromeToolsItem[] = [];
const NOOP = () => {};

// A running tool's glyph carries a small live dot, so the strip says what is on at a glance: green
// while it runs, amber while a vote's results are walked through (the canvas rings are amber too).
function LiveBadge({
  live,
  icon,
  tone = 'emerald',
}: {
  live: boolean;
  icon: React.ReactNode;
  tone?: 'emerald' | 'amber';
}) {
  if (!live) return icon;
  return (
    <span className="relative flex">
      {icon}
      <span
        aria-hidden
        className={`absolute -right-1 -top-1 h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-900 ${
          tone === 'amber' ? 'bg-amber-400' : 'bg-emerald-500'
        }`}
      />
    </span>
  );
}

// Your dots left on the Vote glyph while casting is open: the one number each participant needs.
function CountBadge({ count, icon }: { count: number; icon: React.ReactNode }) {
  return (
    <span className="relative flex">
      {icon}
      <span
        aria-hidden
        className={`absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white dark:ring-slate-900 ${SOLID_BRAND_DARK}`}
      >
        <span className="text-optical-centre">{count}</span>
      </span>
    </span>
  );
}

// The Timer while one runs: the glyph and the live clock, the countdown's drain behind them, and a
// pulse once a countdown reaches 0:00. Ticks only while running (useNow), so a paused timer costs
// nothing.
function TimerClockSegment({
  timer,
  divided = false,
  open,
  onToggle,
}: {
  timer: TabTimer;
  divided?: boolean;
  open: boolean;
  onToggle: Toggle;
}) {
  const now = useNow(timer.running);
  const done = timerDone(timer, now);
  const clock = formatTimerClock(timerDisplayMs(timer, now), timer.mode);
  const kind = timer.mode === 'countdown' ? 'Timer' : 'Stopwatch';
  const button = (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => onToggle(e.currentTarget)}
      aria-label={`${kind} ${clock}`}
      aria-expanded={open}
      style={open ? undefined : timerFillStyle(timer, now)}
      className={`flex h-11 items-center gap-1.5 px-3 transition ${divided ? DIVIDED : ''} ${
        open
          ? PRESSED
          : done
            ? 'animate-pulse text-rose-700 dark:text-rose-300'
            : CLUSTER_CONTROL_REST
      }`}
    >
      <TimerMenuIcon size={16} />
      <span className="select-none text-sm font-semibold tabular-nums">{clock}</span>
    </button>
  );
  // No hover card while open: it would sit over the panel it names. Disabled, not unwrapped, so the button keeps its focus as the panel opens.
  return (
    <HoverCard
      title={kind}
      description="Open the timer: add time, pause, reset or end it."
      disabled={open}
    >
      {button}
    </HoverCard>
  );
}
