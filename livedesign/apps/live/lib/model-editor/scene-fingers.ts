import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

/** Which finger has the viewport (model-pages.md "One finger holds a drag"). three's handles answer every pointer
 *  alike: another finger's move carried the drag to it, and its lift ended it. */
export class Fingers {
  /** The pointer dragging a part or a handle, null when none is. */
  holder: number | null = null;
  // The view is being moved: by one finger, or two pinching.
  private viewing = false;

  constructor(controls: OrbitControls, gizmo: TransformControls) {
    controls.addEventListener('start', () => (this.viewing = true));
    controls.addEventListener('end', () => {
      this.viewing = false;
      gizmo.enabled = true;
    });
    this.joinsView = () => {
      if (!this.viewing) return false;
      gizmo.enabled = false;
      return true;
    };
  }

  /** Whether a press lands while the view is being moved: it joins that (a pinch) and takes no part or handle under
   *  it, the handles let be until every finger lifts. */
  readonly joinsView: () => boolean;

  /** Whether an event is another pointer's while one holds a drag; nothing else hears it. */
  other(e: PointerEvent): boolean {
    if (this.holder === null || e.pointerId === this.holder) return false;
    e.stopImmediatePropagation();
    return true;
  }
}
