'use client';

// The Meeting's active speaker (docs/specs/012-collaboration/meetings.md "The Meeting view"): the loudest voice now,
// held MEETING_SPEAKER_HOLD_MS after they stop, so the ring does not flicker between words. A louder voice takes it at
// once; a quieter one waits for the hold to end.
import { useEffect, useState } from 'react';
import type { VoiceLevel } from '@livehuddle/api-schema';

/** How long the ring stays on someone after their voice stops. */
export const MEETING_SPEAKER_HOLD_MS = 1200;

/** The loudest of `levels` now, a tie to the first; null while nobody speaks. */
export function loudest(levels: ReadonlyMap<string, VoiceLevel>): string | null {
  let best: string | null = null;
  let bestLevel = 0;
  for (const [id, level] of levels) {
    if (level > bestLevel) {
      best = id;
      bestLevel = level;
    }
  }
  return best;
}

export function useActiveSpeaker(levels: ReadonlyMap<string, VoiceLevel>): string | null {
  const now = loudest(levels);
  const [held, setHeld] = useState<string | null>(null);
  // Whoever speaks is held at once (React's adjust-state-while-rendering pattern), and let go a beat after the room
  // falls silent.
  if (now !== null && held !== now) setHeld(now);
  useEffect(() => {
    if (now !== null || held === null) return;
    const timer = setTimeout(() => setHeld(null), MEETING_SPEAKER_HOLD_MS);
    return () => clearTimeout(timer);
  }, [now, held]);
  return now ?? held;
}
