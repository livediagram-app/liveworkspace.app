// The Shapes gallery's UML and ER tiles (docs/specs/010-palette/palette-top-level-categories.md "The Shapes gallery's
// groups", Work Tracker 1965): each a variant of a kind the model already has, set up as the notation draws it, so it
// renders, exports, anchors and reaches the agents as that kind always has. The dot, bullseye and bar take the sizes
// and the solid look the Mermaid and PlantUML imports give them (graph-authoring.ts), so a drawn state machine and an
// imported one match.
import type { ShapeElement } from './element-types';
import type { ShapeKind } from './shape-kind';

type NotationVariant = { kind: ShapeKind; fields: Partial<ShapeElement> };

// An ellipse: a circle stretched, its aspect free so it stays one when resized.
const ellipse = (width: number, height: number, label: string): NotationVariant => ({
  kind: 'circle',
  fields: { width, height, aspectLocked: false, label },
});

export const NOTATION_VARIANTS: Readonly<Record<string, NotationVariant>> = {
  // A class: the entity, titled, with an attribute and an operation (docs/specs/009-elements/entity.md "Not two
  // compartments": a method is a row whose name ends in its brackets).
  'uml-class': {
    kind: 'entity',
    fields: {
      width: 220,
      height: 116,
      label: 'Order',
      entityFields: [
        { name: '- id', type: 'UUID' },
        { name: '- placedAt', type: 'Date' },
        { name: '+ total()', type: 'Money' },
      ],
    },
  },
  'uml-use-case': ellipse(160, 72, 'Use case'),
  'uml-state': {
    kind: 'square',
    fields: { width: 140, height: 64, borderRadius: 'lg', label: 'State' },
  },
  'uml-initial': {
    kind: 'circle',
    fields: { width: 28, height: 28, colorPreset: 'solid', label: '' },
  },
  'uml-final': {
    kind: 'final-state',
    fields: { width: 34, height: 34, colorPreset: 'solid', label: '' },
  },
  'uml-decision': { kind: 'diamond', fields: { width: 48, height: 48, label: '' } },
  'uml-fork': {
    kind: 'square',
    fields: { width: 120, height: 8, colorPreset: 'solid', label: '', aspectLocked: false },
  },
  'erd-attribute': ellipse(128, 56, 'attribute'),
  'erd-relationship': {
    kind: 'diamond',
    fields: { width: 140, height: 80, aspectLocked: false, label: 'has' },
  },
};

/** `el` placed as a UML or ER tile's variant; null when `variant` is not one of them or names another kind. */
export function applyNotationVariant<E extends { shape: string }>(
  el: E,
  variant: string | undefined,
): E | null {
  if (!variant || !Object.hasOwn(NOTATION_VARIANTS, variant)) return null;
  const v = NOTATION_VARIANTS[variant]!;
  return v.kind === el.shape ? { ...el, ...v.fields } : null;
}
