// A film's frame, size and length, and a sound's length (liveworkspace/docs/specs/006-media/file-viewer.md "Describing a
// file"), read by the browser's own player from the file itself.

import type { FileMeta } from '@liveworkspace/files';
import type { Described } from './index';
import { once } from './once';
import { thumbOf, thumbSize } from './thumb';

/** The frame: a second in, past a fade from black; half way through a film shorter than two. */
const FRAME_S = 1;
/** A player that has not read a file's header by now won't. */
const HEADER_MS = 8_000;
const FRAME_MS = 6_000;

const within = (ms: number, signal: AbortSignal) =>
  typeof AbortSignal.any === 'function'
    ? AbortSignal.any([signal, AbortSignal.timeout(ms)])
    : signal;

export async function describeMedia(
  file: File,
  kind: 'video' | 'audio',
  signal: AbortSignal,
): Promise<Described> {
  const url = URL.createObjectURL(file);
  const player = document.createElement(kind);
  player.muted = true;
  player.preload = 'auto';
  if (player instanceof HTMLVideoElement) player.playsInline = true;
  try {
    player.src = url;
    await once(player, 'loadedmetadata', within(HEADER_MS, signal));
    const length = await lengthOf(player, signal);
    const meta: FileMeta = length ? { durationMs: Math.round(length * 1_000) } : {};
    if (!(player instanceof HTMLVideoElement) || !player.videoWidth || !player.videoHeight)
      return { meta, thumb: null };
    meta.width = player.videoWidth;
    meta.height = player.videoHeight;
    const thumb = await frameOf(player, length, signal).catch(() => null);
    return { meta, thumb };
  } finally {
    player.removeAttribute('src');
    player.load();
    URL.revokeObjectURL(url);
  }
}

// A recording streamed as it was made says it never ends: sent to its far end, the player finds the end.
async function lengthOf(player: HTMLMediaElement, signal: AbortSignal): Promise<number> {
  if (Number.isFinite(player.duration)) return player.duration;
  try {
    const found = once(player, 'durationchange', within(FRAME_MS, signal));
    player.currentTime = Number.MAX_SAFE_INTEGER;
    await found;
  } catch {
    return 0;
  }
  return Number.isFinite(player.duration) ? player.duration : 0;
}

async function frameOf(
  video: HTMLVideoElement,
  length: number,
  signal: AbortSignal,
): Promise<Blob | null> {
  const limit = within(FRAME_MS, signal);
  const there = once(video, 'seeked', limit);
  video.currentTime = length > 0 ? Math.min(FRAME_S, length / 2) : 0.001;
  await there;
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await once(video, 'loadeddata', limit);
  return thumbOf(video, thumbSize({ width: video.videoWidth, height: video.videoHeight }));
}
