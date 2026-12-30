'use client';

// A project kit's run on the page (liveworkspace/docs/specs/010-site/site.md "Start a Project"): the setup, one run
// at a time, its Retry with what was made, and Remove Files. The index does the work in one request each.
import { useCallback, useRef, useState } from 'react';
import type { IndexClient, KitId, KitRun, Level } from '@liveworkspace/index-client';
import type { KitTelemetryAction } from '@liveworkspace/telemetry';
import { trackKit } from '@/lib/explorer/telemetry';
import { KIT_TELEMETRY, refusalWords } from './kit-words';

// What a run asks for: the kit, the role, the project's name and the pieces left on.
export type KitAsk = { kit: KitId; level: Level; name: string; pieces?: string[] };

export type KitPhase =
  | { kind: 'setup' }
  | { kind: 'running'; run: KitRun | null }
  | { kind: 'finished'; run: KitRun }
  | { kind: 'confirming'; run: KitRun }
  | { kind: 'removing'; run: KitRun };

type KitRunState = {
  phase: KitPhase;
  // Why the last request was refused, in words, shown where it was asked from.
  error: string | null;
  start: (input: KitAsk) => void;
  retry: () => void;
  askRemove: () => void;
  cancelRemove: () => void;
  remove: () => void;
  reset: () => void;
};

// A run's step for telemetry (liveworkspace/docs/specs/004-index/kits.md "Telemetry"), as liveworkspace.app's own.
export type KitTrack = (action: KitTelemetryAction, kit: KitId) => void;
const trackStep: KitTrack = (action, kit) => trackKit(action, KIT_TELEMETRY[kit]);

const madeOf = (run: KitRun) =>
  Object.fromEntries(run.parts.flatMap((p) => (p.itemId ? [[p.slot, p.itemId]] : [])));

export function useKitRun(
  client: Pick<IndexClient, 'startKit' | 'removeKit'>,
  track: KitTrack = trackStep,
  // Told once Remove Files has deleted a run's files, so the page can say what went.
  onRemoved?: (run: KitRun) => void,
): KitRunState {
  const [phase, setPhase] = useState<KitPhase>({ kind: 'setup' });
  const [error, setError] = useState<string | null>(null);
  // The run's kit, role and name, for Retry.
  const asked = useRef<KitAsk | null>(null);

  const send = useCallback(
    async (previous: KitRun | null) => {
      const input = asked.current!;
      setError(null);
      setPhase({ kind: 'running', run: previous });
      track(previous ? 'Retried' : 'Started', input.kit);
      try {
        const run = await client.startKit(
          previous ? { ...input, folderId: previous.folderId, made: madeOf(previous) } : input,
        );
        if (run.complete) track('Completed', input.kit);
        setPhase({ kind: 'finished', run });
        // Nothing made: the project's folder would stand empty in My Work, so it goes now, and Try Again starts
        // afresh (kits.md "When part of it fails"). Quietly: the run's own words already say it failed.
        if (!run.parts.some((p) => p.itemId))
          void client.removeKit({ folderId: run.folderId, made: {} }).catch(() => {});
      } catch (e) {
        setError(refusalWords(e, 'create'));
        setPhase(previous ? { kind: 'finished', run: previous } : { kind: 'setup' });
      }
    },
    [client, track],
  );

  const start = useCallback(
    (input: KitAsk) => {
      asked.current = input;
      void send(null);
    },
    [send],
  );

  const retry = useCallback(() => {
    // A run that made nothing took its folder back: Try Again is a new run, not a Retry into it.
    if (phase.kind === 'finished')
      void send(phase.run.parts.some((p) => p.itemId) ? phase.run : null);
  }, [phase, send]);

  const askRemove = useCallback(() => {
    if (phase.kind !== 'finished') return;
    setError(null);
    setPhase({ kind: 'confirming', run: phase.run });
  }, [phase]);

  const cancelRemove = useCallback(() => {
    if (phase.kind !== 'confirming') return;
    setError(null);
    setPhase({ kind: 'finished', run: phase.run });
  }, [phase]);

  const remove = useCallback(async () => {
    if (phase.kind !== 'confirming') return;
    const { run } = phase;
    setError(null);
    setPhase({ kind: 'removing', run });
    try {
      await client.removeKit({ folderId: run.folderId, made: madeOf(run) });
      track('Removed', asked.current!.kit);
      setPhase({ kind: 'setup' });
      onRemoved?.(run);
    } catch (e) {
      // The reason stays in the confirm panel, with both its buttons back.
      setError(refusalWords(e, 'remove'));
      setPhase({ kind: 'confirming', run });
    }
  }, [client, onRemoved, phase, track]);

  const reset = useCallback(() => {
    setError(null);
    setPhase({ kind: 'setup' });
  }, []);

  return {
    phase,
    error,
    start,
    retry,
    askRemove,
    cancelRemove,
    remove: () => void remove(),
    reset,
  };
}
