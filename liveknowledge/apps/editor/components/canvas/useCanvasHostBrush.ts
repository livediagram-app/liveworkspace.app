'use client';

import { useEditorContext } from '@/app/document/[id]/EditorContext';
import type { CanvasProps } from '@/components/canvas/Canvas.types';
import { describeOne } from '@/lib/element-names';

// The format brush's canvas props for EditorCanvasHost: what the brush holds, for the Format panel's preview.
export function useCanvasHostBrush(): Pick<CanvasProps, 'formatBrushSource'> {
  const { activeTab, formatSourceId } = useEditorContext();
  // The element the format brush is loaded from (docs/specs/010-palette/stickers.md), for the panel's
  // preview. Resolved here rather than in the panel so the panel stays a
  // renderer and never reaches into the tab.
  const formatSource = formatSourceId
    ? (activeTab.elements.find((el) => el.id === formatSourceId) ?? null)
    : null;
  return {
    // What the brush holds, described for the panel's preview (docs/specs/010-palette/stickers.md):
    // the loaded element's name and the three colours the swatch draws.
    formatBrushSource: formatSource
      ? {
          name: describeOne(formatSource),
          fill: 'fillColor' in formatSource ? formatSource.fillColor : undefined,
          stroke: 'strokeColor' in formatSource ? formatSource.strokeColor : undefined,
          textColor: 'textColor' in formatSource ? formatSource.textColor : undefined,
        }
      : null,
  };
}
