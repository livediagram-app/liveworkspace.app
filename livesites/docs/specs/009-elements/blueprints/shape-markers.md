# Shape markers: blueprint

Derived from [Shape markers](../shape-markers.md). The spec decides; this file only adds
engineering precision. Defaults applied where the spec is silent are ledgered in
[DEFAULTS.md](DEFAULTS.md) and cited as `Dn`.

Scope, by file:

| File                                         | Role                                             |
| -------------------------------------------- | ------------------------------------------------ |
| `../packages/model-core/src/shape-marker.ts` | `ShapeMarker`, `SHAPE_MARKERS` (offer order)     |
| `packages/design/src/element-types.ts`       | `ShapeElement.marker`, `ShapeElement.markerSize` |

## Domain and naming

| Term        | Identifier             | Meaning                                                                                 |
| ----------- | ---------------------- | --------------------------------------------------------------------------------------- |
| Marker      | `ShapeMarker`          | `green-circle`, `orange-circle`, `red-circle`, `checkbox-unchecked`, `checkbox-checked` |
| No marker   | `marker` absent        |                                                                                         |
| Marker size | `markerSize: TextSize` | `scale` (default), `sm`, `md`, `lg`                                                     |

Banned synonyms: "status dot" in code (say marker), "badge", "tick box" (say checkbox marker).

## Behaviour and state

### Export

PNG, SVG and PDF exports do not draw markers [QE11].

## Interfaces and contracts

```ts
export type ShapeMarker =
  'green-circle' | 'orange-circle' | 'red-circle' | 'checkbox-unchecked' | 'checkbox-checked';
export const SHAPE_MARKERS: readonly ShapeMarker[];
// ShapeElement
marker?: ShapeMarker;
markerSize?: TextSize;
export function isSelfDrawingShape(kind: ShapeKind): boolean;
export function applyMarkerToEl(el: Element, marker: ShapeMarker | null): Element;
export function applyMarkerSizeToEl(el: Element, size: TextSize): Element;
```

`validate.ts` does not check `marker` or `markerSize` [GE5].

## Data and persistence

`marker` and `markerSize` are persisted and optional; absent size is `scale`. Clearing writes
`undefined`. No migration.

## Errors and edge cases

| #   | Case                                  | Handling  |
| --- | ------------------------------------- | --------- |
| E3  | Marker stored on a self-drawing shape | Not drawn |

## Security and trust

The marker is a closed union; no element string reaches markup [GE5].

## Testing

| Rule                                    | Test        | File |
| --------------------------------------- | ----------- | ---- |
| Self-drawing shapes never draw a marker | none [GE11] |      |

## Constants and configuration

| Name            | Value                                  | Provenance / safe range |
| --------------- | -------------------------------------- | ----------------------- |
| `SHAPE_MARKERS` | green, orange, red, unchecked, checked | Spec order              |
