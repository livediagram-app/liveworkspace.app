// What one bar hands AI on selected text (docs/specs/007-editor/ai-text-actions.md; blueprint "Behaviour and state",
// "AiTextSurface"): how it reads the words to change, shows a suggestion, and writes or drops it. The page toolbar,
// the label toolbar and the note card each make one; the suggestion itself (useAiTextAction, AiTextPanel) is the same
// for all three.
import type { KeptBlock } from '@/lib/ai-text/ai-text-keep';

/** The words picked to change: as AI text, and the room they have. `P` is the surface's own record of where. */
export type AiTextPicked<P = unknown> = { blocks: KeptBlock[]; maxChars?: number; at: P };

/** What Accept did: written, or why not (a collaborator's hold, the words changed meanwhile). */
export type AiTextAccepted = { ok: true } | { ok: false; why: string };

export type AiTextSurface<P = unknown> = {
  /** The new words show in place (a label), so the card holds no copy of them. */
  inPlace: boolean;
  /** The words to change, or why there are none to. Marks them in place. */
  pick: () => AiTextPicked<P> | { why: string };
  /** Shows a suggestion; whether it overflows the words' box. */
  show: (picked: AiTextPicked<P>, blocks: KeptBlock[]) => { overflows: boolean };
  /** The old words shown while `on` (in place only). */
  showOriginal: (picked: AiTextPicked<P>, on: boolean) => void;
  accept: (picked: AiTextPicked<P>, blocks: KeptBlock[]) => AiTextAccepted;
  /** Drops the suggestion (or the ask under way): the words as they were, focus back in them. */
  discard: (picked: AiTextPicked<P> | null) => void;
};
