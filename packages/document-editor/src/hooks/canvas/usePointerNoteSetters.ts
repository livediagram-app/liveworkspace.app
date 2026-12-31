import { useCallback } from 'react';
import {
  isPointerNote,
  layerSnapTargets,
  snapPointerTip,
  withPointerTip,
  type Element,
  type Layer,
} from '@liveworkspace/document-model';
import { track } from '../../lib/telemetry';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

// The pointer note's tip handle (docs/specs/009-elements/blueprints/pointer-note.md "Tip handle"): let go at `tipAbs`
// (canvas coordinates), the tip snaps to the nearest host point in reach and attaches there, or stays free where it
// was let go. One history step. Whether it attaches is read from the elements as they are, for its telemetry, not from
// inside the commit's updater, which React may run later.
export function usePointerNoteSetters(
  commitElements: (map: (els: Element[]) => Element[]) => void,
  elements: readonly Element[],
  // The tab's layers: a host on a hidden one is never a target (docs/specs/006-document/layers.md "Snapping").
  layers?: Layer[],
) {
  // Read through a ref so the setter keeps one identity across renders (every element view receives it).
  const latest = useLatest(elements);
  const latestLayers = useLatest(layers);
  const setPointerTip = useCallback(
    (elementId: string, tipAbs: { x: number; y: number }) => {
      // What the tip can attach to: never a host on a hidden layer; a locked one stays a target.
      const targets = (els: readonly Element[]) =>
        layerSnapTargets(els as Element[], latestLayers.current);
      const tipped = (els: readonly Element[], el: Element): Element => {
        if (!isPointerNote(el)) return el;
        const snap = snapPointerTip(targets(els), el, tipAbs);
        const { attachedTo: _host, attachAt: _at, ...free } = withPointerTip(el, snap.pointerTip);
        if (!snap.attachedTo) return free;
        return { ...free, attachedTo: snap.attachedTo, attachAt: snap.attachAt };
      };
      const now = latest.current;
      const note = now.find((el) => el.id === elementId);
      if (!note || !isPointerNote(note)) return;
      const attached = !!(tipped(now, note) as { attachedTo?: string }).attachedTo;
      commitElements((els) => els.map((el) => (el.id === elementId ? tipped(els, el) : el)));
      track('Element', 'Changed', attached ? 'PointerAttach' : 'PointerTip');
    },
    [commitElements, latest, latestLayers],
  );
  return { setPointerTip };
}
