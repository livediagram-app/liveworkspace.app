# Annotations: blueprint

Derived from [Annotations](../annotations.md). The note it carries is specified in
[Rich-text notes](../rich-text-notes.md) and blueprinted in [rich-text-notes.md](rich-text-notes.md).
The spec decides; this file only adds engineering precision. Defaults applied where the spec is
silent are ledgered in [DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                                  | Role                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| `packages/design/src/element-types.ts`                | `AnnotationElement`                                                 |
| `packages/design/src/element-union.ts`                | `isBoxed` and the `BoxedElement` union include `'annotation'`       |
| `packages/design/src/factories.ts`                    | `createAnnotation`, `ANNOTATION_SIZE`                               |
| `packages/design/src/colors.ts`                       | Per-type colour and padding defaults; `DARK_INK`; `supportsColours` |
| `packages/design/src/themes.ts`                       | `THEME_COLOUR_FIELDS.annotation`: fill + stroke                     |
| `packages/design/src/svg-render-describe.ts`          | Export shape: an ellipse                                            |
| `apps/live/lib/canvas.ts`                             | `inheritedSizeFor` keeps the marker size                            |
| `apps/live/lib/themes.ts`                             | `deriveNewBoxedColours` treats an annotation like a shape           |
| `packages/edit-operations/src/operations/add-kind.ts` | An agent's add: `createAnnotation(0, 0)`                            |

## Domain and naming

| Term         | Identifier                                | Meaning                                         |
| ------------ | ----------------------------------------- | ----------------------------------------------- |
| Annotation   | `AnnotationElement`, `type: 'annotation'` | A boxed marker whose purpose is to carry a note |
| Marker size  | `ANNOTATION_SIZE` (`44`)                  | Width and height of a new annotation            |
| Note popover | `NotePopover`                             | The shared editor; see the notes blueprint      |

Banned synonyms: "pin", "marker note", "callout" (a web
component), "tooltip" for the hover preview.

## Behaviour and state

### Add

2. An agent's edit operation adds one (`add-kind.ts`: `createAnnotation(0, 0)`, then placed).
3. A new annotation is `44 × 44` and `aspectLocked: true` (see Constants); `inheritedSizeFor`
   returns its own size whatever is selected.

### Everything else

Invariants:

- **I1:** an annotation has no inline label editor; `elementHasText` is false for it.
- **I2:** a new annotation is 44 × 44 regardless of the selection.

## Interfaces and contracts

```ts
// packages/design/src/element-types.ts (abridged)
export type AnnotationElement = {
  id: ElementId;
  type: 'annotation';
  layerId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  note?: string;
  noteRich?: TextRun[];
  fillColor?: string; // circle
  strokeColor?: string; // ring + glyph
  textColor?: string; // declared, unused
  label?: string; // declared, no UI sets it
  locked?: boolean;
  link?: ElementLink;
  commentThread?: CommentThread;
  action?: ElementAction;
  rotation?: number;
  aspectLocked?: boolean;
  // …remaining shared boxed fields, declared for the union paths
};

// packages/design/src/factories.ts
export function createAnnotation(x: number, y: number): AnnotationElement;
```

`validate.ts` accepts `'annotation'` in its type vocabulary and requires no extra field. The wire
format treats `type` as an open string.

## Data and persistence

- **Persisted:** the boxed fields plus `note` / `noteRich`, in the tab JSON.
- **Migration:** none.
- **Visual export:** an ellipse in the element's fill and stroke; no glyph, no note (D88) [QD11].

## Errors and edge cases

| #   | Case                                        | Handling                                            |
| --- | ------------------------------------------- | --------------------------------------------------- |
| E3  | Marker near the top of the viewport         | Preview flips below when `rect.top - GAP < 120`     |
| E4  | Marker near a side edge                     | Preview centre clamped by `MAX_W / 2 + EDGE_MARGIN` |
| E5  | Long note                                   | Preview clipped at 15rem with a fade [QD10]         |
| E9  | Annotation dropped on a shape via icon fold | Not an icon; `acceptsInlineIcon` is shape-only      |

## Presentation and UX

- Colours (D89): light fill `#e0f2fe`, stroke `#0ea5e9`; dark fill `DARK_INK.annotationFill`
  (`#1c2533`, a shade above the dark shape fill), stroke `DARK_INK.stroke` (`#64748b`); padding
  `none`. A theme sets fill and stroke only.

## Observability

The code emits no log here (GD1).

## Testing

| Rule                                         | Test                                         | File                                                                   |
| -------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| New marker is 44 × 44, no note               | `createAnnotation is a 44x44 boxed marker`   | `packages/design/src/factories.test.ts`                                |
| No inline text (I1)                          | `elementHasText` false for annotation        | `packages/design/src/element-has-text.test.ts`                         |
| No shadow; arrows do not hide behind it      | shadow / arrow-behind exclusions             | `../packages/element-model/src/shadow.test.ts`, `arrow-behind.test.ts` |
| Dark fill a shade above the shape fill (D89) | lifts an annotation marker a shade above ... | `packages/design/src/canvas-ink.test.ts`                               |
| Themes fill + stroke, not text               | none                                         | (GD7)                                                                  |
| Glyph and ring at 3:1 in both appearances    | none                                         | (GD16) [QD18]                                                          |
| `supportsColours` true                       | none                                         | (GD7)                                                                  |
| Export draws an ellipse                      | none                                         | (GD7)                                                                  |

## Constants and configuration

| Name                      | Value                      | Provenance / safe range                 | Home                                                 |
| ------------------------- | -------------------------- | --------------------------------------- | ---------------------------------------------------- |
| `ANNOTATION_SIZE`         | `44`                       | Spec "~44 px"; 32 to 56                 | `factories.ts`                                       |
| `DARK_INK.annotationFill` | `#1c2533`                  | A shade above `DARK_INK.fill` `#141b26` | `colors.ts`                                          |
| `EDGE_MARGIN`             | `VIEWPORT_EDGE_MARGIN` = 8 | Shared popover margin                   | `../packages/workbench/src/lib/clamp-to-viewport.ts` |
