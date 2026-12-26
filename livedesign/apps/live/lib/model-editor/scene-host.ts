// What the model viewport (scene.ts) asks of the editor round it (docs/specs/032-model/model-pages.md "The viewport").
import type { Vec3 } from '@livedesign/model-engine';

/** What the viewport asks of the editor. */
export type SceneHost = {
  canEdit: () => boolean;
  snap: () => number;
  /** A press picked a unit's parts (null: empty space); `add` is Shift. */
  pick: (ids: readonly string[] | null, add: boolean) => void;
  /** A finished drag or gizmo gesture, as one edit. */
  moved: (delta: Vec3) => void;
  turned: (turn: Vec3, pivot: Vec3) => void;
  sized: (factor: Vec3, pivot: Vec3) => void;
  /** A frame was drawn (the camera or the parts moved): the selection bar follows (selectionBox). */
  drawn?: () => void;
  /** The plate's button, printed on the plate before its name, was clicked (ModelPlateButton opens its menu). */
  plateButton?: () => void;
  /** A double-click on a part, after its first click picked it (a text part opens its words). */
  doubleClick?: () => void;
};
