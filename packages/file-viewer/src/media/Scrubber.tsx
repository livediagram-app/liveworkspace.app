'use client';

// A player's position (liveworkspace/docs/specs/006-media/file-viewer.md "Accessibility"): the browser's own slider, drawn
// as the viewer draws it, with the time each side.
import { fileClock } from '@liveworkspace/files';
import type { Player } from './use-player';

export function Scrubber({ player }: { player: Player }) {
  const { time, length, seek } = player;
  const at = length > 0 ? Math.min(1, time / length) : 0;
  const now = fileClock(time * 1_000);
  const all = length > 0 ? fileClock(length * 1_000) : '';
  return (
    <>
      <span aria-hidden className="shrink-0 text-xs font-medium tabular-nums text-white/85">
        {now}
      </span>
      <span className="relative flex h-11 min-w-0 flex-1 items-center">
        <span aria-hidden className="relative h-1.5 w-full rounded-full bg-white/25">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-white"
            style={{ width: `${at * 100}%` }}
          />
        </span>
        <input
          type="range"
          aria-label="Position"
          aria-valuetext={all ? `${now} of ${all}` : now}
          min={0}
          max={length || 1}
          step="any"
          disabled={!(length > 0)}
          value={Math.min(time, length || 1)}
          onChange={(e) => seek(Number(e.target.value))}
          className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white"
          style={{ left: `${at * 100}%` }}
        />
      </span>
      <span aria-hidden className="shrink-0 text-xs font-medium tabular-nums text-white/75">
        {all}
      </span>
    </>
  );
}
