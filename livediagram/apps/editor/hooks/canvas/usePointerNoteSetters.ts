import { useCallback } from 'react';
import {
  isPointerNote,
  layerSnapTargets,
  pointerTipTarget,
  snapPointerTip,
  withPointerTip,
  type Element,
  type Layer,
} from '@livediagram/document';
import { track } from '@/lib/telemetry';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import type { SnapGuideStore } from '@liveworkspace/workbench/hooks/canvas/useSnapGuideState';

/** What the tip handle is doing: moving (show the anchors in reach), let go (commit), or taken back (clear). */
type PointerTipPhase = 'preview' | 'commit' | 'cancel';

// The pointer note's tip handle (docs/specs/009-elements/pointer-note.md "Attaching the tip"): while it is dragged,
// the host in reach shows its arrow anchors through the same snap-dot overlay an arrow's end uses (the anchor in reach
// filled); let go at `tipAbs` (canvas coordinates), the tip snaps to that anchor and attaches there, or stays free
// where it was let go. One history step. Whether it attaches is read from the elements as they are, for its
// telemetry, not from inside the commit's updater, which React may run later.
export function usePointerNoteSetters(
  commitElements: (map: (els: Element[]) => Element[]) => void,
  elements: readonly Element[],
  snapGuideStore?: SnapGuideStore,
  // The tab's layers: a host on a hidden one is never a target (docs/specs/006-document/layers.md "Snapping").
  layers?: Layer[],
) {
  // Read through a ref so the setter keeps one identity across renders (every element view receives it).
  const latest = useLatest(elements);
  const latestLayers = useLatest(layers);
  const setPointerTip = useCallback(
    (
      elementId: string,
      tipAbs: { x: number; y: number },
      phase: PointerTipPhase = 'commit',
    ): { x: number; y: number } | null => {
      // What the tip can attach to: never a host on a hidden layer; a locked one stays a target.
      const targets = (els: readonly Element[]) =>
        layerSnapTargets(els as Element[], latestLayers.current);
      const now = latest.current;
      const note = now.find((el) => el.id === elementId);
      if (phase !== 'preview') snapGuideStore?.set({ snapTargets: [] });
      if (!note || !isPointerNote(note) || phase === 'cancel') return null;
      if (phase === 'preview') {
        const target = pointerTipTarget(targets(now), note, tipAbs);
        snapGuideStore?.set({
          snapTargets: target
            ? target.anchors.map((a) => ({
                x: a.at.x,
                y: a.at.y,
                active: a.anchor === target.hit.anchor,
              }))
            : [],
        });
        // The tip shows where it will land: on the anchor it would take, as an arrow's end jumps to one.
        return target ? target.hit.at : null;
      }
      const tipped = (els: readonly Element[], el: Element): Element => {
        if (!isPointerNote(el)) return el;
        const snap = snapPointerTip(targets(els), el, tipAbs);
        const {
          attachedTo: _host,
          attachAt: _at,
          pointerAnchor: _anchor,
          ...free
        } = withPointerTip(el, snap.pointerTip);
        if (!snap.attachedTo) return free;
        return {
          ...free,
          attachedTo: snap.attachedTo,
          attachAt: snap.attachAt,
          pointerAnchor: snap.pointerAnchor,
        };
      };
      const attached = !!(tipped(now, note) as { attachedTo?: string }).attachedTo;
      commitElements((els) => els.map((el) => (el.id === elementId ? tipped(els, el) : el)));
      track('Element', 'Changed', attached ? 'PointerAttach' : 'PointerTip');
      return null;
    },
    [commitElements, latest, snapGuideStore, latestLayers],
  );
  return { setPointerTip };
}
