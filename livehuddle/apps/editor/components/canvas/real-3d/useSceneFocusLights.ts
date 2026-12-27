'use client';

// The Focus Lights' lit domes for Real3DLayer (focus-lights.ts): built only once the board has a Focus Light, laid from
// the lights' places as the pieces are built or dragged, and written again whenever the lights' store says a state
// changed (lib/office/focus-lights.ts). Nothing in the frame loop: the scene's own calm frames draw the change.

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Element } from '@livehuddle/document';
import { deskLightsNow, subscribeDeskLights } from '@/lib/office/focus-lights';
import { frameToCanvas, pieceFrame } from '@/lib/real-3d/piece-frame';
import { createFocusLights, type FocusLightPlace } from './focus-lights';
import { signLampPlaces, useSceneSignLamps } from './sign-lamps';
import { wakeSceneFrames } from './frame-end';
import type { SceneState } from './real3d-scene-kit';
import type { Real3DEngine } from './useReal3DEngine';

/** Each Focus Light's dome on the canvas: the middle of its model's frame. */
export function focusLightDomes(elements: readonly Element[]): FocusLightPlace[] {
  const out: FocusLightPlace[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'focus-light') continue;
    const p = frameToCanvas(pieceFrame(el), 0, 0);
    out.push({ id: el.id, x: p.x, y: p.y });
  }
  return out;
}

/**
 * Each light's place as its model is drawn: from the board the pieces were built from (`built`), and those a gesture
 * has changed since (drawn on their own, useLiftedPieces.ts) from the board as it is. The same list while none moves.
 */
export function drawnPlaces<P extends { id: string }>(
  base: readonly P[],
  built: readonly Element[],
  elements: readonly Element[],
  placesOf: (pieces: readonly Element[], board: readonly Element[]) => P[],
): readonly P[] {
  if (elements === built) return base;
  const was = new Set(built);
  const moved = placesOf(
    elements.filter((el) => !was.has(el)),
    elements,
  );
  if (moved.length === 0) return base;
  const at = new Map(base.map((p) => [p.id, p]));
  for (const p of moved) at.set(p.id, p);
  return [...at.values()];
}

function useDrawnPlaces<P extends { id: string }>(
  elements: readonly Element[],
  built: readonly Element[],
  placesOf: (pieces: readonly Element[], board: readonly Element[]) => P[],
): readonly P[] {
  const base = useMemo(() => placesOf(built, built), [built, placesOf]);
  return useMemo(
    () => drawnPlaces(base, built, elements, placesOf),
    [base, built, elements, placesOf],
  );
}

function useSceneFocusLights(
  engineRef: RefObject<Real3DEngine | null>,
  places: readonly FocusLightPlace[],
): void {
  const placesRef = useRef(places);
  const writeRef = useRef<() => void>(() => {});
  const any = places.length > 0;
  useEffect(() => {
    placesRef.current = places;
    writeRef.current();
  }, [places]);
  useEffect(() => {
    const e = engineRef.current;
    if (!e || !any) return;
    const lights = createFocusLights();
    e.scene.add(lights.object);
    const write = () => {
      lights.update(placesRef.current, deskLightsNow());
      wakeSceneFrames();
    };
    writeRef.current = write;
    write();
    const unsubscribe = subscribeDeskLights(write);
    return () => {
      writeRef.current = () => {};
      unsubscribe();
      e.scene.remove(lights.object);
      lights.dispose();
    };
  }, [engineRef, any]);
}

/**
 * Every status light in the scene: the Focus Lights' domes and the Room Signs' lamps (sign-lamps.ts), each where its
 * piece is drawn, a piece in a drag included (`built` is the board the pieces' geometry was built from).
 */
export function useSceneStatusLights(
  engineRef: RefObject<Real3DEngine | null>,
  staticRef: RefObject<SceneState>,
  elements: readonly Element[],
  built: readonly Element[],
): void {
  useSceneFocusLights(engineRef, useDrawnPlaces(elements, built, focusLightDomes));
  useSceneSignLamps(engineRef, staticRef, useDrawnPlaces(elements, built, signLampPlaces));
}
