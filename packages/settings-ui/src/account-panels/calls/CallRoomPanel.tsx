'use client';

// Settings › Calls › Room Behind a New Meeting (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new
// Meeting", Work Tracker 2073): the livehuddle room Go to Space reaches, Team Pod until another is chosen, each with the
// picture livehuddle's own start shows. Nothing is fetched, so it is whole as it opens, whatever the Spaces above it do.
import { useId } from 'react';
import {
  CALL_ROOM_DEFAULT,
  CALL_ROOMS,
  type CallRoomChoice as Room,
} from '@liveworkspace/index-client';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideMonitor } from '@liveworkspace/icons/lucide';
import { spacePreview } from '@liveworkspace/template-previews/space-preview';
import type { CallRoomChoice } from '../../account-model';
import { Choice } from './Choice';

const ScreenGlyph = /* @__PURE__ */ lucideGlyph(lucideMonitor, 12);

function RoomCard({
  room,
  checked,
  onSelect,
}: {
  room: Room;
  checked: boolean;
  onSelect: () => void;
}) {
  const line = useId();
  return (
    <Choice
      group="call-room"
      card={room.kind}
      checked={checked}
      onSelect={onSelect}
      label={room.name}
      describedBy={line}
      className="h-full"
    >
      {/* The template previews are light-canvas art: the tile re-lights them in dark (preview-art-tile.css). */}
      <span
        aria-hidden
        className="preview-art-tile flex aspect-[16/10] w-full items-center justify-center bg-slate-50 p-2 [&>svg]:h-full [&>svg]:w-full"
      >
        {spacePreview(room.kind)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 border-t border-slate-200 px-2.5 py-2 sm:px-3 dark:border-slate-700">
        <span className="flex min-w-0 items-start justify-between gap-1 sm:gap-2">
          <span className="min-w-0 text-sm font-semibold break-words text-slate-900 dark:text-white">
            {room.name}
          </span>
          {room.screen && (
            <span
              aria-hidden
              className="flex h-5 shrink-0 items-center gap-1 text-xs text-slate-600 dark:text-slate-400"
            >
              <ScreenGlyph />
              <span className="max-sm:sr-only">Screen</span>
            </span>
          )}
        </span>
        <span id={line} className="text-xs text-pretty text-slate-600 dark:text-slate-400">
          {room.kind === CALL_ROOM_DEFAULT && 'Default. '}
          {room.line}
          {room.screen && <span className="sr-only"> Has a Screen.</span>}
        </span>
      </span>
    </Choice>
  );
}

export function CallRoomPanel({ value, onChange }: CallRoomChoice) {
  return (
    <div className="scroll-mt-24 space-y-4" data-call-rooms="">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        A Meeting opens on everyone’s video. Go to Space takes you into this room underneath, the
        same one for everyone in the call. It is used for every new Meeting you start, from any app.
      </p>
      <div
        role="radiogroup"
        aria-label="Room Behind a New Meeting"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {CALL_ROOMS.map((room) => (
          <RoomCard
            key={room.kind}
            room={room}
            checked={room.kind === value}
            onSelect={() => onChange(room.kind)}
          />
        ))}
      </div>
      <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-400">
        <span aria-hidden className="mt-0.5 shrink-0">
          <ScreenGlyph />
        </span>
        <span>
          Rooms with a Screen show what the call is about on the wall. Each person sees it with
          their own access, so someone who can’t open it still can’t.
        </span>
      </p>
    </div>
  );
}
