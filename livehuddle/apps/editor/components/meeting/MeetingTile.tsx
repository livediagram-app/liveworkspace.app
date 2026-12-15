'use client';

// One person in the Meeting view (docs/specs/012-collaboration/meetings.md "The Meeting view"): their live camera when
// it is on, else their avatar's bust large on a wash of their colour, with their name and microphone on a chip at the
// foot; a ring in their colour while they are the active speaker. Memoised: a level tick re-renders the speaker's chip,
// never a video.
import { memo, type CSSProperties } from 'react';
import { lucideMicOff } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livehuddle/ui';
import type { VoiceLevel } from '@livehuddle/api-schema';
import { HeadFront } from '@livehuddle/avatar/components/avatar-sprite-head';
import { skinTones } from '@livehuddle/avatar/components/avatar-sprite-palette';
import { AvatarSkin } from '@livehuddle/avatar/components/avatar-sprite-skin';
import type { AvatarConfig } from '@livehuddle/avatar/config';
import type { MeetingPerson } from '@/lib/meeting/meeting-roster';
import { tileLabel } from '@/lib/meeting/meeting-words';
import { MediaVideo } from '@/components/calls/MediaBubble';
import { FeedSpinner } from '@/components/calls/FeedStarting';
import { Bars } from '@/components/calls/TalkingBars';

const MicOffIcon = lucideGlyph(lucideMicOff, 12);

/** The sprite's head and shoulders, in its own pixels: the mini view's bust, drawn large. */
export function MeetingBust({
  config,
  color,
  className = '',
}: {
  config: AvatarConfig;
  color: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      data-meeting-bust=""
      viewBox="1 0 14 14"
      shapeRendering="crispEdges"
      className={className}
    >
      <rect x={6} y={9} width={4} height={1} fill={skinTones(config.skin).dark} />
      <rect x={3} y={10} width={10} height={4} fill={color} />
      <rect x={2} y={11} width={12} height={3} fill={color} />
      <AvatarSkin skin={config.skin}>
        <HeadFront gender={config.gender} hair={config.hair} colour={config.hairColour} />
      </AvatarSkin>
    </svg>
  );
}

function MeetingTileView({
  person,
  video,
  videoStarting,
  level,
  speaking,
  className = '',
}: {
  person: MeetingPerson;
  video: MediaStream | null;
  videoStarting: boolean;
  level: VoiceLevel;
  // The active speaker: held a moment after they stop, so the ring does not flicker between words.
  speaking: boolean;
  className?: string;
}) {
  const style = {
    '--meeting-tile-ring': person.color,
    '--meeting-tile-wash': `color-mix(in srgb, ${person.color} 18%, rgb(226 232 240))`,
    '--meeting-tile-wash-dark': `color-mix(in srgb, ${person.color} 22%, rgb(15 23 42))`,
  } as CSSProperties;
  const name = person.self ? `${person.name} (You)` : person.name;
  return (
    <li
      data-meeting-tile={person.self ? 'self' : person.id}
      data-speaking={speaking ? '' : undefined}
      aria-label={tileLabel(name, speaking, person.muted)}
      style={style}
      className={`relative aspect-video min-h-0 w-full overflow-hidden rounded-2xl bg-[var(--meeting-tile-wash)] shadow-sm transition-shadow duration-200 motion-reduce:transition-none dark:bg-[var(--meeting-tile-wash-dark)] ${
        speaking
          ? 'shadow-[0_0_0_3px_var(--meeting-tile-ring)]'
          : 'ring-1 ring-slate-300/70 dark:ring-slate-700/70'
      } ${className}`}
    >
      {video ? (
        <MediaVideo stream={video} fit="cover" mirrored={person.self} />
      ) : (
        <span aria-hidden className="absolute inset-0 flex items-center justify-center">
          <MeetingBust
            config={person.config}
            color={person.color}
            className="h-[46%] w-auto drop-shadow-sm"
          />
        </span>
      )}
      {videoStarting && !video ? <FeedSpinner size={24} label /> : null}
      <span
        aria-hidden
        className="absolute bottom-2 left-2 flex max-w-[calc(100%-16px)] items-center gap-1.5 rounded-lg bg-slate-950/70 px-2 py-1 text-xs leading-4 font-medium text-white"
      >
        {person.muted ? (
          <span data-meeting-muted="" className="flex text-rose-300">
            <MicOffIcon />
          </span>
        ) : null}
        <span className="truncate">{name}</span>
        {level > 0 && !person.muted ? <Bars level={level} color="#fff" /> : null}
      </span>
    </li>
  );
}

export const MeetingTile = memo(MeetingTileView);
