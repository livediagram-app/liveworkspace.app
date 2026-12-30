// What a drag on the empty canvas does: Select (sweeps a marquee) or Pan (scrolls). Holding Space always pans.

import { useState } from 'react';
import type { CanvasTool } from '@/lib/canvas-tool';
import { startsOnHand } from '@liveworkspace/workbench/hooks/editor/useModeDefaultTool';

export function useCanvasTool({ defaultPan = false }: { defaultPan?: boolean } = {}) {
  // Default to Hand (pan) on a phone or a touch-first screen (an iPad with no trackpad or mouse), Select
  // wherever a mouse or trackpad is present: on a touchscreen a drag-on-empty far more often
  // means "scroll the canvas". Lazy initial read is safe during the
  // static-export render (see isMobileViewportSync). `defaultPan` forces
  // Hand on every viewport, used by the read-only embed view (docs/specs/013-workspace/embeds.md).
  return useState<CanvasTool>(() => (defaultPan || startsOnHand() ? 'pan' : 'select'));
}
