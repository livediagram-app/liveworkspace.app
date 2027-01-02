'use client';

// One <video> or <audio> and its state (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "An
// address that runs out"). The browser's own player, driven by the viewer's controls; when its address stops working
// another is asked for and it carries on at the same second.

import { useEffect, useRef, useState, type RefObject } from 'react';
import { failureOf } from '../failure';
import { useFrame, useFrameKeys } from '../frame';
import type { ViewerFile } from '../types';

export const SEEK_S = 5;
export const RATES = [1, 1.25, 1.5, 2, 0.75] as const;

export type Player = {
  /** Spread on the element. */
  bind: {
    ref: RefObject<HTMLVideoElement & HTMLAudioElement>;
    src: string | undefined;
    preload: 'metadata';
    onLoadedMetadata: () => void;
    onDurationChange: () => void;
    onTimeUpdate: () => void;
    onPlay: () => void;
    onPause: () => void;
    onEnded: () => void;
    onWaiting: () => void;
    onPlaying: () => void;
    onError: () => void;
  };
  ready: boolean;
  playing: boolean;
  /** Playing, but waiting for bytes. */
  waiting: boolean;
  time: number;
  /** Seconds; 0 when it is not known. */
  length: number;
  rate: number;
  muted: boolean;
  /** Its own size, a video's, once known. */
  size: { width: number; height: number } | null;
  toggle: () => void;
  seek: (to: number) => void;
  nudge: (by: number) => void;
  nextRate: () => void;
  toggleMuted: () => void;
};

const UNPLAYABLE = 3; // MediaError.MEDIA_ERR_DECODE: the bytes came, and aren't a film or a sound it knows.

export function usePlayer(file: ViewerFile): Player {
  const { client, report } = useFrame();
  const { id, share } = file;
  const el = useRef<HTMLVideoElement & HTMLAudioElement>(null!);
  const [src, setSrc] = useState<string>();
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [ready, setReady] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState((file.file.durationMs ?? 0) / 1_000);
  const [rate, setRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [size, setSize] = useState<Player['size']>(null);
  // Where to carry on from, once the new address has loaded; and whether the last address ever played.
  const resume = useRef<{ time: number; playing: boolean } | null>(null);
  const worked = useRef(false);

  useEffect(() => {
    let live = true;
    client.address(id, share, round > 0).then(
      ({ url }) => {
        if (!live) return;
        // The same address again: the element is told to read it afresh, as nothing about it changes.
        if (el.current?.getAttribute('src') === url) el.current.load();
        setSrc(url);
      },
      (error: unknown) => live && report(id, failureOf(error)),
    );
    return () => {
      live = false;
    };
  }, [client, id, share, round, report]);

  // A player taken away lets go of its connection.
  useEffect(() => {
    const player = el.current;
    return () => {
      player?.pause?.();
      player?.removeAttribute('src');
      player?.load?.();
    };
  }, []);

  const play = () => {
    // Refused (a browser that wants a press first) or stopped by a pause: it stays paused.
    void Promise.resolve(el.current?.play()).catch(() => undefined);
  };
  const seek = (to: number) => {
    if (!el.current) return;
    const at = Math.max(0, length > 0 ? Math.min(length, to) : to);
    el.current.currentTime = at;
    setTime(at);
  };
  const readLength = () => {
    const d = el.current?.duration;
    // A film streamed as it was recorded does not know its own length: what was measured stands.
    if (d && Number.isFinite(d)) setLength(d);
  };
  const toggle = () => (el.current?.paused ? play() : el.current?.pause());

  // Space plays from anywhere in the viewer but on a button, whose own press it is.
  useFrameKeys((e) => {
    if (e.key !== ' ' || (e.target as Element | null)?.closest?.('button, a')) return false;
    toggle();
    return true;
  });

  return {
    bind: {
      ref: el,
      src,
      preload: 'metadata',
      onLoadedMetadata: () => {
        const player = el.current;
        if (!player) return;
        worked.current = true;
        readLength();
        if (player.videoWidth && player.videoHeight)
          setSize({ width: player.videoWidth, height: player.videoHeight });
        player.playbackRate = rate;
        const from = resume.current;
        resume.current = null;
        if (from) {
          player.currentTime = from.time;
          if (from.playing) play();
        }
        setReady(true);
        report(id, 'ready');
      },
      onDurationChange: readLength,
      onTimeUpdate: () => {
        if (!resume.current) setTime(el.current?.currentTime ?? 0);
      },
      onPlay: () => setPlaying(true),
      onPause: () => {
        if (!resume.current) setPlaying(false);
      },
      onEnded: () => setPlaying(false),
      onWaiting: () => setWaiting(true),
      onPlaying: () => setWaiting(false),
      onError: () => {
        const player = el.current;
        // Nothing asked for yet, or an address being changed.
        if (!player || !src) return;
        const again = round === 0 || worked.current;
        if (!again || player.error?.code === UNPLAYABLE) return report(id, 'broken');
        worked.current = false;
        resume.current ??= { time: time, playing };
        setRound((n) => n + 1);
      },
    },
    ready,
    playing,
    waiting,
    time,
    length,
    rate,
    muted,
    size,
    toggle,
    seek,
    nudge: (by) => seek((el.current?.currentTime ?? 0) + by),
    nextRate: () => {
      const next = RATES[(RATES.indexOf(rate as (typeof RATES)[number]) + 1) % RATES.length]!;
      setRate(next);
      if (el.current) el.current.playbackRate = next;
    },
    toggleMuted: () => {
      setMuted(!muted);
      if (el.current) el.current.muted = !muted;
    },
  };
}
