// Real 3D's Clocks (docs/specs/009-elements/social-pieces.md "Clock"): their hands moved once a minute.

import { useEffect, type RefObject } from 'react';
import type { Element } from '@livehuddle/document';
import { piecesMesh } from '@/lib/real-3d/scene-pieces';
import { buildGroup, type SceneState } from './real3d-scene-kit';
import type { Real3DEngine } from './useReal3DEngine';

export function useSceneClocks(
  engineRef: RefObject<Real3DEngine | null>,
  staticRef: RefObject<SceneState>,
  elements: readonly Element[],
  pieceBase: readonly Element[],
  paletteKey: string,
): void {
  // Clocks tick once a minute (social-pieces.md "Clock"), at the viewer's own time: at each minute their models alone are built
  // again over the frozen ones, so their hands move without rebuilding the board. Nothing runs between minutes.
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const clocks = elements.filter((el) => el.type === 'shape' && el.shape === 'world-clock');
    if (!clocks.length) return;
    const st = staticRef.current;
    let drawn: (() => void) | null = null;
    // Drawn on their own only once a minute has passed: until then the pieces' own geometry shows them.
    let ticked = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A Clock whose wall is cut down goes with it, hands and all (hung-away.ts).
    const seen = () => clocks.filter((el) => !st.away.ids.has(el.id));
    const draw = () => {
      drawn?.();
      drawn = null;
      const up = seen();
      if (!up.length) return;
      const restore = up.map((el) => st.lift(el.id));
      const group = buildGroup(piecesMesh(up, elements), e.mats);
      e.scene.add(group.group);
      drawn = () => {
        e.scene.remove(group.group);
        group.dispose();
        restore.forEach((f) => f());
      };
    };
    const next = () => {
      timer = setTimeout(
        () => {
          ticked = true;
          draw();
          next();
        },
        60_000 - (Date.now() % 60_000) + 20,
      );
    };
    next();
    let up = '';
    const unfollow = st.away.follow(() => {
      const now = seen()
        .map((el) => el.id)
        .join('|');
      if (now === up) return;
      up = now;
      if (ticked) draw();
    });
    return () => {
      unfollow();
      clearTimeout(timer);
      drawn?.();
    };
  }, [engineRef, staticRef, elements, pieceBase, paletteKey]);
}
