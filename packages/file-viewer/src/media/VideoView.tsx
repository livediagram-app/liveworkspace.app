'use client';

// A video on the stage (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"): the browser's own player
// at the video's shape, its controls over its foot. They go while it plays and nothing moves.
import { useEffect, useRef, useState } from 'react';
import { Spinner, Tooltip } from '@liveworkspace/ui';
import { useRoomSize } from '@liveworkspace/ui/viewer-parts';
import { Opening } from '../chrome/Opening';
import { FOCUS } from '../chrome/controls';
import {
  FullIcon,
  LeaveFullIcon,
  MutedIcon,
  PauseIcon,
  PlayIcon,
  SoundIcon,
  type Icon,
} from '../chrome/glyphs';
import { useFrame, useLayer } from '../frame';
import type { ViewerFile } from '../types';
import { Scrubber } from './Scrubber';
import { playerKeys } from './player-keys';
import { usePlayer } from './use-player';

const CONTROLS_REST_MS = 2_500;
const WIDESCREEN = { width: 16, height: 9 };

type FullScreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

function RoundButton({
  icon: Glyph,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/15 motion-reduce:transition-none ${FOCUS}`}
      >
        <Glyph aria-hidden />
      </button>
    </Tooltip>
  );
}

export function VideoView({ file }: { file: ViewerFile }) {
  const { layout } = useFrame();
  const player = usePlayer(file);
  const room = useRef<HTMLDivElement>(null);
  const roomSize = useRoomSize(room);
  const box = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const { width, height } = file.file;
  const shape = player.size ?? (width && height ? { width, height } : WIDESCREEN);
  const scale = Math.min(roomSize.width / shape.width, roomSize.height / shape.height);

  // The controls rest while it plays and nothing moves. A paused one always shows them.
  const [resting, setResting] = useState(false);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { playing } = player;
  const wake = () => {
    setResting(false);
    if (rest.current) clearTimeout(rest.current);
    rest.current = setTimeout(() => setResting(true), CONTROLS_REST_MS);
  };
  useEffect(() => {
    if (!playing) return;
    rest.current = setTimeout(() => setResting(true), CONTROLS_REST_MS);
    return () => {
      if (rest.current) clearTimeout(rest.current);
      setResting(false);
    };
  }, [playing]);
  const hidden = playing && resting;

  useEffect(() => {
    const read = () => setFull(document.fullscreenElement === box.current && box.current !== null);
    document.addEventListener('fullscreenchange', read);
    return () => document.removeEventListener('fullscreenchange', read);
  }, []);
  const leaveFull = () => void document.exitFullscreen?.().catch(() => undefined);
  useLayer(full, leaveFull);
  const toggleFull = () => {
    if (full) return leaveFull();
    const video = player.bind.ref.current as FullScreenVideo | null;
    // An iPhone fills its screen with the video alone.
    if (box.current?.requestFullscreen) void box.current.requestFullscreen().catch(() => undefined);
    else video?.webkitEnterFullscreen?.();
  };

  return (
    <div
      ref={room}
      className={`absolute flex items-center justify-center ${
        layout.phone
          ? 'inset-x-0 inset-y-2'
          : layout.tablet
            ? 'inset-x-[72px] inset-y-9'
            : 'inset-x-[120px] inset-y-9'
      }`}
    >
      <div
        ref={box}
        data-player=""
        onKeyDown={(e) => {
          wake();
          playerKeys(player)(e);
        }}
        onPointerMove={wake}
        className={`relative overflow-hidden bg-black ${full || layout.phone ? '' : 'rounded-xl'} ${hidden ? 'cursor-none' : ''} ${
          player.ready ? '' : 'invisible'
        }`}
        style={full ? undefined : { width: shape.width * scale, height: shape.height * scale }}
      >
        <video
          {...player.bind}
          playsInline
          aria-label={file.name}
          // A finger's first tap brings the controls back; a press plays or pauses.
          onPointerUp={(e) => {
            if (e.button !== 0) return;
            const seen = !hidden;
            wake();
            if (e.pointerType === 'mouse' || seen) player.toggle();
          }}
          className="block size-full"
        />
        {player.playing && player.waiting ? (
          <span
            role="status"
            aria-label="Loading"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <Spinner size={34} />
          </span>
        ) : null}
        <div
          className={`absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-3 pb-2 pt-12 transition-opacity duration-short has-[:focus-visible]:opacity-100 motion-reduce:transition-none sm:px-5 sm:pb-3 ${
            hidden ? 'pointer-events-none opacity-0' : ''
          }`}
        >
          <RoundButton
            icon={player.playing ? PauseIcon : PlayIcon}
            label={player.playing ? 'Pause' : 'Play'}
            onClick={player.toggle}
          />
          <Scrubber player={player} />
          {layout.phone ? null : (
            <>
              <Tooltip label="Speed">
                <button
                  type="button"
                  aria-label={`Speed, ${player.rate}×`}
                  onClick={player.nextRate}
                  className={`h-9 min-w-12 shrink-0 cursor-pointer rounded-full px-3 text-[13px] font-semibold transition-colors hover:bg-white/15 motion-reduce:transition-none pointer-coarse:h-11 ${FOCUS}`}
                >
                  <span className="text-optical-line">{player.rate}×</span>
                </button>
              </Tooltip>
              <RoundButton
                icon={player.muted ? MutedIcon : SoundIcon}
                label={player.muted ? 'Turn Sound On' : 'Turn Sound Off'}
                onClick={player.toggleMuted}
              />
            </>
          )}
          <RoundButton
            icon={full ? LeaveFullIcon : FullIcon}
            label={full ? 'Leave Full Screen' : 'Full Screen'}
            onClick={toggleFull}
          />
        </div>
      </div>
      {player.ready ? null : <Opening name={file.name} />}
    </div>
  );
}
