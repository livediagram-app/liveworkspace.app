'use client';

// The Meeting view (docs/specs/012-collaboration/meetings.md "The Meeting view"): while you are in a meeting group,
// a layer over the canvas (under app dialogs) with the Meeting's name, how many are in it and the quiet Go to Space;
// a grid of tiles, one per person, you first, paging past nine (six on a phone) with the active speaker kept on the
// page; a shared screen on the main stage with the tiles in a strip beside it; and the call's own controls at the foot.
// The same call drives it: nothing here joins, publishes or subscribes, it reads the call's stores and tells the call
// which page is shown (setMeetingPage) so only those cameras are received. In a Space that is a call, the tab's own
// Meeting pins the call's item as its large tile (calls-from-items.md "The item in a Meeting", Work Tracker 1937).
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  lucideChevronLeft,
  lucideChevronRight,
  lucideLayoutGrid,
  lucideUsers,
} from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@livehuddle/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { VoiceLevel } from '@livehuddle/api-schema';
import {
  levelNow,
  micOn,
  SELF_MEDIA_ID,
  useCallMedia,
  useCallPeers,
  useCallSelf,
  type CallPeer,
  type CallSelf,
} from '@/lib/calls/calls-store';
import { useMeeting, setMeetingPage, type MeetingState } from '@/lib/meeting/meeting-store';
import {
  MEETING_SELF_ID,
  membersOf,
  useMeetingRoster,
  type MeetingPerson,
} from '@/lib/meeting/meeting-roster';
import {
  gridColumns,
  meetingSharer,
  orderMembers,
  pageCount,
  pageOf,
  pageSizeFor,
} from '@/lib/meeting/meeting-groups';
import { leaveLabel, meetingTitle, peopleCount, waitingLine } from '@/lib/meeting/meeting-words';
import { useAwaitingAnswers } from '@/lib/meeting/meeting-invites';
import { useMeetingItem } from '@/lib/meeting/meeting-item';
import { useStaleClock } from '@/components/calls/TalkingBars';
import { MediaVideo } from '@/components/calls/MediaBubble';
import { MeetingTile } from './MeetingTile';
import { MeetingControls } from './MeetingControls';
import { MeetingItemStage, MeetingItemTile } from './MeetingItemStage';
import { useActiveSpeaker } from './useActiveSpeaker';
import { useMeetingCovers } from './useMeetingCovers';

const GridIcon = lucideGlyph(lucideLayoutGrid, 18);
const PeopleIcon = lucideGlyph(lucideUsers, 16);
const PrevIcon = lucideGlyph(lucideChevronLeft, 16);
const NextIcon = lucideGlyph(lucideChevronRight, 16);

/** Where the header must stand to clear the top-right corner card: end its left edge and 16px from the right, and be
 *  as tall as the card's top and bottom together, so its row sits on the card's centre line. */
type CornerClear = { readonly right: number; readonly height: number };

function cornerClearNow(): CornerClear | null {
  const rect = document.querySelector<HTMLElement>('[data-corner-row]')?.getBoundingClientRect();
  if (!rect || !rect.width) return null;
  return {
    right: Math.ceil(window.innerWidth - rect.left + 16),
    height: Math.round(rect.top + rect.bottom),
  };
}

function useCornerClear(): CornerClear | null {
  const [clear, setClear] = useState<CornerClear | null>(null);
  useEffect(() => {
    const measure = () => setClear(cornerClearNow());
    measure();
    const corner = document.querySelector<HTMLElement>('[data-corner-row]');
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (corner) observer?.observe(corner);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return clear;
}

/** Your level on your own tile: only while your microphone is live. */
function selfLevel(self: CallSelf): VoiceLevel {
  return self.canSpeak && micOn(self) ? self.level : 0;
}

export type MeetingViewProps = {
  // Go to Space, or Leave Meeting in a side meeting.
  onLeave: () => void;
  // The Collaborators modal (People).
  onOpenPeople?: () => void;
  // Your status is Do Not Disturb: nobody's level shows (you hear nobody).
  doNotDisturb?: boolean;
};

/** The view, while you are in a Meeting; nothing in the Space. */
export function MeetingView(props: MeetingViewProps) {
  const meeting = useMeeting();
  if (!meeting) return null;
  return <OpenMeetingView key={meeting.meetingId} meeting={meeting} {...props} />;
}

function OpenMeetingView({
  meeting,
  onLeave,
  onOpenPeople,
  doNotDisturb = false,
}: MeetingViewProps & { meeting: MeetingState }) {
  useMeetingCovers();
  const titleId = useId();
  const roster = useMeetingRoster();
  const self = useCallSelf();
  const peers = useCallPeers();
  const media = useCallMedia();
  const awaiting = useAwaitingAnswers();
  const phone = useIsMobileViewport();
  // A lost stop clears a stale level, as the bars on the canvas do.
  useStaleClock(peers);
  // The call's item: the tab's own Meeting alone shows it, pinned large until this person unpins it.
  const callItem = useMeetingItem();
  const item = meeting.kind === 'space' ? callItem : null;
  const [itemPinned, setItemPinned] = useState(true);

  const members = useMemo(() => membersOf(roster, meeting.meetingId), [roster, meeting.meetingId]);
  const ordered = useMemo(() => {
    const you = members.find((p) => p.self) ?? null;
    return orderMembers(
      you,
      members.filter((p) => !p.self),
    );
  }, [members]);
  const levelOf = (person: MeetingPerson): VoiceLevel => {
    if (person.self) return selfLevel(self);
    return doNotDisturb ? 0 : levelNow(peers.get(person.id));
  };
  const levels = new Map<string, VoiceLevel>();
  for (const p of ordered) levels.set(p.id, levelOf(p));
  const speaker = useActiveSpeaker(levels);

  // One screen on the main stage: another member's, the lowest call session first, else yours.
  const sharer = meetingSharer(MEETING_SELF_ID, self.screen === 'on', sharersOf(ordered, peers));
  const sharerPerson = sharer === null ? null : (ordered.find((p) => p.id === sharer) ?? null);
  const screen =
    sharer === null
      ? null
      : (media.get(sharer === MEETING_SELF_ID ? SELF_MEDIA_ID : sharer)?.screen ?? null);
  const otherSharerName = sharerPerson && !sharerPerson.self ? sharerPerson.name : null;

  // What holds the stage: a shared screen, else the item while pinned, else the grid (the item its first tile).
  const itemOnStage = !!item && itemPinned && !screen;
  const itemInGrid = !!item && !itemOnStage && !screen;
  // Pages: past nine tiles (six on a phone), the speaker kept on the page shown. The item's tile in the grid takes one.
  const size = pageSizeFor(phone) - (itemInGrid ? 1 : 0);
  const pages = pageCount(ordered.length, size);
  const [page, setPage] = useState(0);
  const at = Math.min(page, pages - 1);
  const ids = ordered.map((p) => p.id);
  const shownIds = pageOf(ids, at, size, speaker);
  const shownKey = shownIds.join('|');
  useEffect(() => {
    // The call receives the shown page's cameras first (meetings.md "Large meetings"); never your own.
    setMeetingPage(shownKey.split('|').filter((id) => id !== MEETING_SELF_ID));
  }, [shownKey]);
  const byId = new Map(ordered.map((p) => [p.id, p]));
  const shown = shownIds.map((id) => byId.get(id)!).filter(Boolean);

  const cornerClear = useCornerClear();

  // Focus starts on the leave button, so a keyboard user is in the Meeting, not on the canvas behind it.
  const leaveRef = useRef<HTMLButtonElement>(null);
  useEffect(() => leaveRef.current?.focus({ preventScroll: true }), []);

  const tile = (person: MeetingPerson, className?: string) => {
    const id = person.self ? SELF_MEDIA_ID : person.id;
    const peer = person.self ? undefined : peers.get(person.id);
    return (
      <MeetingTile
        key={person.self ? 'self' : person.id}
        person={person}
        video={media.get(id)?.video ?? null}
        videoStarting={person.self ? self.camera === 'starting' : peer?.videoStarting === true}
        level={levels.get(person.id) ?? 0}
        speaking={speaker === person.id}
        className={className}
      />
    );
  };

  const waitingNames = [...awaiting]
    .map((id) => roster.people.find((p) => p.id === id)?.name)
    .filter((n): n is string => !!n);
  const title = meetingTitle(meeting.kind, meeting.name ?? null);
  const gridTiles = shown.length + (itemInGrid ? 1 : 0);
  const columns = gridColumns(gridTiles, phone);

  return (
    <section
      data-meeting-view=""
      aria-labelledby={titleId}
      className="absolute inset-0 z-[var(--z-overlay)] flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      // The canvas behind never sees a press, a wheel or a right click made here.
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
    >
      <header
        className="flex h-14 shrink-0 items-center gap-3 px-4 pt-[env(safe-area-inset-top)] sm:px-6"
        // Go to Space stands clear of the top-right corner card (Share and the account), never under it, on its line.
        style={
          cornerClear ? { paddingRight: cornerClear.right, height: cornerClear.height } : undefined
        }
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-600/10 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300"
        >
          <GridIcon />
        </span>
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 id={titleId} className="truncate text-[15px] font-semibold">
            {title}
          </h2>
          <span className="shrink-0 text-[13px] text-slate-600 dark:text-slate-400">
            {peopleCount(Math.max(1, ordered.length))}
          </span>
        </div>
        <Button
          ref={leaveRef}
          variant="ghost"
          size="sm"
          className="ml-auto"
          data-meeting-leave=""
          onClick={onLeave}
        >
          {leaveLabel(meeting.kind)}
        </Button>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col px-3 pb-2 sm:px-6">
        {screen && sharerPerson ? (
          <ScreenStage
            phone={phone}
            stream={screen}
            sharerName={sharerPerson.self ? 'You are sharing' : `${sharerPerson.name} is sharing`}
          >
            {item ? <MeetingItemTile item={item} className="w-44 shrink-0 sm:w-auto" /> : null}
            {shown.map((p) => tile(p, 'shrink-0 w-44 sm:w-auto'))}
          </ScreenStage>
        ) : item && itemOnStage ? (
          <MeetingItemStage item={item} phone={phone} onUnpin={() => setItemPinned(false)}>
            {shown.map((p) => tile(p, 'shrink-0 w-44 sm:w-auto'))}
          </MeetingItemStage>
        ) : (
          <ul
            aria-label="People in this meeting"
            data-meeting-grid=""
            data-columns={columns}
            className="mx-auto grid min-h-0 w-full flex-1 content-center gap-3"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              // Tiles as large as fit: the grid never grows wider than its rows of 16:9 can be tall.
              maxWidth: `calc((100dvh - 15rem) / ${Math.ceil(gridTiles / columns)} * 16 / 9 * ${columns})`,
            }}
          >
            {item && itemInGrid ? (
              <MeetingItemTile item={item} onPin={() => setItemPinned(true)} />
            ) : null}
            {shown.map((p) => tile(p))}
          </ul>
        )}
        {waitingNames.length > 0 ? (
          <p
            data-meeting-waiting=""
            aria-live="polite"
            className="pt-2 text-center text-[13px] text-slate-600 dark:text-slate-400"
          >
            {waitingLine(waitingNames)}
          </p>
        ) : null}
        {pages > 1 ? <Pager at={at} pages={pages} onPage={setPage} /> : null}
      </div>

      <footer className="flex shrink-0 justify-center px-3 pt-1 pb-[max(env(safe-area-inset-bottom),12px)]">
        <MeetingControls
          sharerName={otherSharerName}
          doNotDisturb={doNotDisturb}
          people={
            onOpenPeople ? (
              <Button variant="ghost" size="sm" onClick={onOpenPeople} aria-label="People">
                <PeopleIcon />
                <span className="hidden sm:inline">People</span>
              </Button>
            ) : null
          }
          leave={
            <Button variant="secondary" size="sm" onClick={onLeave} className="ml-1">
              {leaveLabel(meeting.kind)}
            </Button>
          }
        />
      </footer>
    </section>
  );
}

/** The members sharing a screen, with the call session each shares from (the one-screen tie-break). */
function sharersOf(
  members: readonly MeetingPerson[],
  peers: ReadonlyMap<string, CallPeer>,
): { id: string; sessionId: string }[] {
  const out: { id: string; sessionId: string }[] = [];
  for (const p of members) {
    if (p.self) continue;
    const screen = peers.get(p.id)?.screen;
    if (screen) out.push({ id: p.id, sessionId: screen.sessionId });
  }
  return out;
}

/** A shared screen on the main stage, contained, its sharer named over it; the tiles in a strip beside (below on a phone). */
function ScreenStage({
  phone,
  stream,
  sharerName,
  children,
}: {
  phone: boolean;
  stream: MediaStream;
  sharerName: string;
  children: ReactNode;
}) {
  return (
    <div
      data-meeting-screen=""
      className={`flex min-h-0 flex-1 gap-3 ${phone ? 'flex-col' : 'flex-row'}`}
    >
      <figure className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl bg-slate-900 shadow-sm">
        <MediaVideo stream={stream} fit="contain" />
        <figcaption className="absolute top-2 left-2 rounded-lg bg-slate-950/70 px-2 py-1 text-xs font-medium text-white">
          {sharerName}
        </figcaption>
      </figure>
      <ul
        aria-label="People in this meeting"
        className={`flex shrink-0 gap-3 overflow-auto ${
          phone ? 'flex-row pb-1' : 'w-56 flex-col pr-1'
        }`}
      >
        {children}
      </ul>
    </div>
  );
}

function Pager({
  at,
  pages,
  onPage,
}: {
  at: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-1 pt-2">
      <Button
        variant="ghost"
        size="xs"
        aria-label="Previous page"
        disabled={at === 0}
        onClick={() => onPage(at - 1)}
      >
        <PrevIcon />
      </Button>
      <span aria-live="polite" className="min-w-14 text-center text-[13px] tabular-nums">
        {at + 1} of {pages}
      </span>
      <Button
        variant="ghost"
        size="xs"
        aria-label="Next page"
        disabled={at >= pages - 1}
        onClick={() => onPage(at + 1)}
      >
        <NextIcon />
      </Button>
    </nav>
  );
}
