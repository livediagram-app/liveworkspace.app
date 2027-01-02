'use client';
// Where what is selected stands on the page, in page px (docs/specs/004-interface-design/device-preview.md): its
// section is never dimmed, and the camera opens over it. Measured when the selection, the site or the page's height
// changes, never on a scroll.
import { useEffect, useLayoutEffect, useReducer, useState } from 'react';
import { FRAME_MOVED } from '../canvas-motion';
import { frameOf, type Box } from '../frame-geometry';
import { useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { useHold } from './hold-store';

type Boxes = { section: Box | null; node: Box | null };
const NONE: Boxes = { section: null, node: null };

const same = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5);

export function useSelectedBoxes(width: number): Boxes {
  const { site } = useSite();
  const selection = useSiteEditor((s) => s.selection);
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const pageId = useSiteEditor((s) => s.pageId) ?? site?.pages[0]?.id ?? null;
  const { pageHeight } = useHold();
  const [moved, onMoved] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener(FRAME_MOVED, onMoved);
    return () => window.removeEventListener(FRAME_MOVED, onMoved);
  }, []);
  const [boxes, setBoxes] = useState<Boxes>(NONE);
  useLayoutEffect(() => {
    const remeasure = () => {
      const drawn = selection && pageId ? frameOf(pageId, breakpoint) : null;
      const el = drawn?.root.querySelector<HTMLElement>(
        `[data-section="${CSS.escape(selection!.sectionId)}"]`,
      );
      const node =
        drawn && selection?.nodeId
          ? drawn.root.querySelector(
              `[data-node="${CSS.escape(selection.nodeId)}"]:not([data-section])`,
            )
          : null;
      const next: Boxes = drawn
        ? {
            section: el ? drawn.toFrame(el.getBoundingClientRect()) : null,
            node: node ? drawn.toFrame(node.getBoundingClientRect()) : null,
          }
        : NONE;
      setBoxes((was) =>
        same(was.section, next.section) && same(was.node, next.node) ? was : next,
      );
    };
    remeasure();
  }, [selection, site, pageId, breakpoint, pageHeight, width, moved]);
  return boxes;
}
