'use client';
// When the camera steps aside (docs/specs/004-interface-design/device-preview.md "The camera"): while the pointer is
// on it, or what the pointer is on or what is selected reaches under it. A press always goes through.
import { useEffect, useRef, useState } from 'react';
import { cameraInScreen } from '@liveworkspace/design-model/device-body';
import { frameHost, frameOf, type Box } from '../frame-geometry';
import { siteEditorState } from '../site-editor-store';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { underCamera } from './device-hold';
import type { ShownBody } from './shown-body';

/** How near the camera the pointer opens it, in page px. */
const NEAR = 10;

export function useCameraOpen(body: ShownBody, scroll: number, selected: Box | null): boolean {
  const camera = cameraInScreen(body.geometry);
  const main = useOptionalEditorContext()?.canvasMainRef;
  const [hovered, setHovered] = useState(false);
  const now = useRef({ camera, scroll });
  useEffect(() => {
    now.current = { camera, scroll };
  });
  const has = camera !== null;
  useEffect(() => {
    const el = main?.current;
    if (!el || !has) return;
    const onMove = (e: PointerEvent) => {
      const { camera: at, scroll: down } = now.current;
      const { pageId, breakpoint } = siteEditorState();
      const path = e.composedPath();
      const host = pageId ? frameHost(pageId, breakpoint) : null;
      const drawn = at && host && path.includes(host) ? frameOf(pageId!, breakpoint) : null;
      if (!drawn || !at) {
        setHovered(false);
        return;
      }
      const h = drawn.host.getBoundingClientRect();
      const x = (e.clientX - h.left) / drawn.scale;
      const y = (e.clientY - h.top) / drawn.scale;
      const point = { top: y - NEAR, left: x - NEAR, width: 2 * NEAR, height: 2 * NEAR };
      if (underCamera(point, at, down)) {
        setHovered(true);
        return;
      }
      // The deepest thing under the pointer, when it is a part of a section rather than the section itself.
      const part = path.find(
        (t): t is Element => t instanceof Element && t.hasAttribute('data-node'),
      );
      setHovered(
        !!part &&
          !part.hasAttribute('data-section') &&
          underCamera(drawn.toFrame(part.getBoundingClientRect()), at, down),
      );
    };
    const onLeave = () => setHovered(false);
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [main, has]);
  if (!camera) return false;
  return hovered || (selected !== null && underCamera(selected, camera, scroll));
}
