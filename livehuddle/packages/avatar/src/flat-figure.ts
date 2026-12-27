// The sprite a character is drawn with on the floor where the 3D scene cannot be (a browser that gives no WebGL,
// docs/specs/008-canvas/3d-engine.md "Without WebGL"): null while the scene draws the figures, as it nearly always
// does, so the sprite's code loads only where it is needed. Read by AvatarWalker.
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';
import type { AvatarSprite } from './components/avatar-sprite';

export const flatFigure = createStateStore<{ readonly Sprite: typeof AvatarSprite } | null>(null);

/** Draws every character flat from now on, once the sprite has loaded. */
export async function drawFiguresFlat(): Promise<void> {
  const { AvatarSprite: Sprite } = await import('./components/avatar-sprite');
  flatFigure.set({ Sprite });
}
