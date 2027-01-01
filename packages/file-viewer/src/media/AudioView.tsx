'use client';

// A sound (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"): a card with its name, a waveform that
// is decoration, its position, and Back 10, Play and the speed.
import { useMemo } from 'react';
import { fileSize, fileTypeLine, stemOf } from '@liveworkspace/files';
import { FOCUS } from '../chrome/controls';
import { FILE_ICONS, PauseIcon, PlayIcon } from '../chrome/glyphs';
import { useFrame } from '../frame';
import type { ViewerFile } from '../types';
import { Scrubber } from './Scrubber';
import { playerKeys } from './player-keys';
import { usePlayer } from './use-player';
import { waveOf } from './wave';

const BACK_S = 10;
const Sign = FILE_ICONS.audio;

export function AudioView({ file }: { file: ViewerFile }) {
  const { layout } = useFrame();
  const player = usePlayer(file);
  const bars = layout.phone ? 40 : 80;
  const wave = useMemo(() => waveOf(file.name, bars), [file.name, bars]);
  const played = player.length > 0 ? (player.time / player.length) * bars : 0;
  const words = [
    fileTypeLine(file.name, 'audio'),
    fileSize(file.file.size),
    file.addedBy ? `Added by ${file.addedBy}` : null,
  ].filter(Boolean);
  const side = `h-11 w-16 cursor-pointer rounded-full text-[13px] font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white motion-reduce:transition-none ${FOCUS}`;
  return (
    <div className="absolute inset-0 flex overflow-y-auto px-4 py-4 sm:px-20">
      <section
        aria-label={stemOf(file.name)}
        data-player=""
        onKeyDown={playerKeys(player)}
        className="m-auto w-full max-w-[640px] rounded-3xl border border-white/10 bg-slate-900 p-6 sm:p-9"
      >
        <audio {...player.bind} className="hidden" />
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/10"
          >
            <Sign size={26} />
          </span>
          <div className="min-w-0">
            <h3 className="m-0 text-[17px] font-semibold leading-6 [overflow-wrap:anywhere]">
              {stemOf(file.name)}
            </h3>
            <p className="m-0 mt-0.5 text-[13px] leading-5 text-white/65">{words.join(' · ')}</p>
          </div>
        </div>
        <div aria-hidden className="mt-8 flex h-[84px] items-center justify-between">
          {wave.map((height, i) => (
            <span
              key={i}
              className={`w-1 rounded-full ${i < played ? 'bg-white' : 'bg-white/30'}`}
              style={{ height }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Scrubber player={player} />
        </div>
        <div className="mt-1 flex items-center justify-center gap-4">
          <button type="button" onClick={() => player.nudge(-BACK_S)} className={side}>
            <span className="text-optical-line">Back 10</span>
          </button>
          <button
            type="button"
            aria-label={player.playing ? 'Pause' : 'Play'}
            onClick={player.toggle}
            className={`flex size-16 cursor-pointer items-center justify-center rounded-full bg-white text-slate-900 transition-colors hover:bg-white/90 motion-reduce:transition-none focus-visible:outline-offset-2 ${FOCUS}`}
          >
            {player.playing ? (
              <PauseIcon size={26} aria-hidden />
            ) : (
              <PlayIcon size={26} aria-hidden />
            )}
          </button>
          <button
            type="button"
            aria-label={`Speed, ${player.rate}×`}
            onClick={player.nextRate}
            className={side}
          >
            <span className="text-optical-line">{player.rate}×</span>
          </button>
        </div>
      </section>
    </div>
  );
}
