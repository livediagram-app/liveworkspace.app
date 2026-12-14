// A text box's Backdrop (docs/specs/011-theme/page-designs.md "Backdrop per text box"): the person's say over the soft
// plate under its words. Absent is Auto (the contrast guard decides); `on` always lays it, `off` never does. A leaf
// module, so the element types, the validation and the guard read one list.

export const TEXT_BACKDROPS = ['on', 'off'] as const;
export type TextBackdrop = (typeof TEXT_BACKDROPS)[number];
// What a control offers: Auto is the field's absence.
export type TextBackdropChoice = TextBackdrop | 'auto';

export function isTextBackdrop(v: unknown): v is TextBackdrop {
  return v === 'on' || v === 'off';
}

/** A text's pinned Backdrop, or undefined while it follows the guard (Auto, or anything that is not a text). */
export function backdropOf(el: { type: string; backdrop?: unknown }): TextBackdrop | undefined {
  return el.type === 'text' && isTextBackdrop(el.backdrop) ? el.backdrop : undefined;
}
