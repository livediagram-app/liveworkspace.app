'use client';

// In a Meeting, seen from the Space (docs/specs/012-collaboration/meetings.md "Staying in the Space"): a violet pill
// over the head of everyone in one, a crossed headset and "In a Meeting", above their name chip and every status,
// scaled with the character (capped on screen at a close zoom), so someone walking up sees it before they speak. Its hover card says they cannot hear the
// Space. Drawn in the canvas's overlay beside the raised hands.
import { useLayoutEffect, useRef } from 'react';
import { billboardOrigin, SPACE_BILLBOARD_ATTR } from '@livehuddle/avatar/billboard';
import { avatarGlides } from '@livehuddle/avatar/relay';
import { AVATAR_HEIGHT } from '@livehuddle/avatar/walk';
import { lucideHeadphoneOff } from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livehuddle/ui';
import { useCanvasZoomSelector } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import type { Point } from '@/lib/calls/hearing';
import { inMeetingIds, useMeetingRoster } from '@/lib/meeting/meeting-roster';
import { badgeLine, IN_A_MEETING } from '@/lib/meeting/meeting-words';
import type { TalkingBarsPeer } from '@/components/calls/TalkingBars';

const HeadsetOffIcon = lucideGlyph(lucideHeadphoneOff, 12);

/** How far above the feet the pill's centre sits, in the character's px: clear of the name chip and its status. */
const BADGE_RISE = 30;

/** The pill's largest size on screen, as a multiple of its own: clear at a close walking zoom, never dominating. */
export const MEETING_BADGE_MAX_SCREEN_SCALE = 1.15;

/** The pill's scale inside the canvas: the character's, capped so zoom never draws it past the screen cap. */
export function meetingBadgeScale(characterScale: number, zoom: number): number {
  return Math.min(characterScale, MEETING_BADGE_MAX_SCREEN_SCALE / Math.max(zoom, 0.01));
}

export function meetingBadgeAt(at: Point, scale: number): Point {
  return { x: at.x, y: at.y - (AVATAR_HEIGHT + BADGE_RISE) * scale };
}

/** The pill itself, also the people list's chip. */
export function InAMeetingPill({ small = false }: { small?: boolean }) {
  return (
    <span
      aria-hidden
      data-in-meeting=""
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-600 font-semibold whitespace-nowrap text-white shadow-sm ring-2 ring-white dark:bg-violet-500 dark:ring-slate-900 ${
        small ? 'px-1.5 py-px text-[10px] leading-4' : 'px-2 py-0.5 text-[11px] leading-4'
      }`}
    >
      <HeadsetOffIcon />
      <span className="text-optical-line">{IN_A_MEETING}</span>
    </span>
  );
}

function Placed({ peer }: { peer: TalkingBarsPeer }) {
  const placed = useRef<HTMLDivElement>(null);
  const from = useRef(peer.at);
  useLayoutEffect(() => {
    const glides = avatarGlides(from.current, peer.at, peer.glideMs, peer.walking);
    from.current = peer.at;
    if (placed.current) {
      placed.current.style.transition = glides
        ? `left ${peer.glideMs}ms linear, top ${peer.glideMs}ms linear`
        : '';
    }
  }, [peer.at, peer.glideMs, peer.walking]);
  const centre = meetingBadgeAt(peer.at, peer.scale);
  // Only re-renders while the cap is what changes, never through a zoom the cap doesn't reach.
  const scale = useCanvasZoomSelector((zoom) => meetingBadgeScale(peer.scale, zoom));
  const line = badgeLine(peer.name);
  return (
    <div
      ref={placed}
      data-meeting-badge={peer.id}
      {...SPACE_BILLBOARD_ATTR}
      className="absolute z-10 -translate-x-1/2 -translate-y-1/2 motion-safe:animate-card-rise"
      style={{
        left: centre.x,
        top: centre.y,
        ...billboardOrigin(peer.at.x - centre.x, peer.at.y - centre.y, '50%', '50%'),
      }}
    >
      <HoverCard title={IN_A_MEETING} description={line}>
        <span
          role="img"
          aria-label={line}
          className="pointer-events-auto block origin-center"
          style={{ transform: `scale(${scale})` }}
        >
          <InAMeetingPill />
        </span>
      </HoverCard>
    </div>
  );
}

export function MeetingBadges({ peers }: { peers: readonly TalkingBarsPeer[] }) {
  const inMeeting = inMeetingIds(useMeetingRoster());
  if (inMeeting.size === 0) return null;
  return (
    <>
      {peers
        .filter((p) => inMeeting.has(p.id))
        .map((p) => (
          <Placed key={p.id} peer={p} />
        ))}
    </>
  );
}
