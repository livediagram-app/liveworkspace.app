'use client';

// The canvas parts that show the view, reading it where they draw it
// (docs/specs/008-canvas/blueprints/viewport-store.md "Inside the canvas"): what renders them takes no
// view, so a zoom tick renders these and not the chrome around them.

import type { ComponentProps } from 'react';
import { ZoomControls } from '@/components/chrome/ZoomControls';
import { useViewportOf } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import type { View } from '@liveworkspace/workbench/lib/viewport-store';

const zoomOf = (v: View) => v.zoom;

// The corner zoom controls, showing the zoom from the viewport store.
export function ViewZoomControls(
  props: Omit<ComponentProps<typeof ZoomControls>, 'zoom' | 'zoomOff'>,
) {
  return <ZoomControls {...props} zoom={useViewportOf(zoomOf)} />;
}
