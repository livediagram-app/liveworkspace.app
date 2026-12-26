// How Model AI's change is made (docs/specs/032-model/model-ai.md "What it may change"; blueprint model-ai.md "The
// editor"): on the model as it is now, each part the AI kept by its id keeps what it was not shown (keepUnshown: a
// drawing's outline, a mirror, textures, a lock, and a text part's letters while its words and face stand), a locked
// part stays as it is, and a drawing with no outline to keep is left out. Every text part still without letters is drawn before the one edit, so the turn is
// one undo step. Pure but for the letters' drawing, which is handed in; linear in the parts.
import {
  keepLocked,
  keepUnshown,
  setPlate,
  setSurface,
  type Model,
  type Outline,
  type Part,
} from '@livedesign/model-engine';
import type { ModelAiChange } from '@livedesign/api-schema';

/** The model the change makes, and how many drawings it could not keep. */
export function madeModel(current: Model, change: ModelAiChange): { model: Model; lost: number } {
  let lost = 0;
  let model = current;
  if (change.parts) {
    const held = new Map(current.parts.map((p) => [p.id, p]));
    const parts: Part[] = [];
    for (const p of change.parts) {
      const next = keepUnshown(held.get(p.id), p);
      if (next.shape === 'outline' && !next.outline) lost += 1;
      else parts.push(next);
    }
    model = keepLocked(current, { ...current, parts });
  }
  if (change.plate) model = setPlate(model, change.plate);
  if (change.surface) model = setSurface(model, change.surface);
  return { model, lost };
}

/** A text part's letters as drawn: its outline, null when its face could not be drawn. */
export type DrawLetters = (text: string, font: string | undefined) => Promise<Outline | null>;

// A mirrored part's letters are reflected across its own Y, as mirrorParts makes them.
const reflected = (o: Outline): Outline => ({
  ...o,
  contours: o.contours.map((ring) => ring.map(([x, y]) => [x, 1 - y] as [number, number])),
});

/** The model with every text part's letters drawn, each word and face once. A part whose face fails stays without:
 *  the canvas draws it once the face loads. */
export async function withLetters(model: Model, draw: DrawLetters): Promise<Model> {
  const due = model.parts.filter((p) => p.shape === 'text' && !p.outline);
  if (!due.length) return model;
  const drawn = new Map<string, Promise<Outline | null>>();
  const key = (p: Part) => JSON.stringify([p.text ?? 'Text', p.font ?? null]);
  for (const p of due)
    if (!drawn.has(key(p)))
      drawn.set(
        key(p),
        draw(p.text ?? 'Text', p.font).catch(() => null),
      );
  const outlines = new Map<string, Outline | null>();
  for (const [k, made] of drawn) outlines.set(k, await made);
  return {
    ...model,
    parts: model.parts.map((p) => {
      if (p.shape !== 'text' || p.outline) return p;
      const outline = outlines.get(key(p));
      if (!outline) return p;
      return { ...p, outline: p.flip ? reflected(outline) : outline };
    }),
  };
}
