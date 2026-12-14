// The chart context-menu rows (docs/specs/009-elements/pie-chart.md): the Chart category glyph and the slice
// animation picker. Split from context-menu-rows.tsx (which re-exports everything here) so that file keeps the
// generic look-and-feel rows.

import { type ReactNode } from 'react';
import { animationLabel, PIE_ANIMS, type AnimationSpeed, type PieAnim } from '@liveplanner/project';
import { MenuToggleRow } from './context-menu-input-rows';

import { AnimationPreviewTile } from '@/components/palette/AnimationPreviewTile';
import { PieAnimPreview } from '@/components/palette/animation-previews-existing';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { SpeedTiles, withNone } from '@/components/palette/context-menu-tiles';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideChartColumn } from '@liveworkspace/icons/lucide';

// The animation picker: a None-prepended tile grid, then a Speed row + a Repeat toggle once an animation is picked.
// `header` adds the "Animation" label.
type AnimTilesProps<T extends string> = {
  anim: T | null;
  speed: AnimationSpeed;
  repeat: boolean;
  onSet: (v: T | null) => void;
  onSetSpeed: (v: AnimationSpeed) => void;
  onSetRepeat: (v: boolean) => void;
};
function AnimTiles<T extends string>({
  anims,
  glyphFor,
  header = true,
  anim,
  speed,
  repeat,
  onSet,
  onSetSpeed,
  onSetRepeat,
}: AnimTilesProps<T> & {
  anims: readonly T[];
  glyphFor: (v: T | null) => ReactNode;
  header?: boolean;
}) {
  return (
    <>
      {header ? (
        <p className="px-3 pb-1 pt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
          Animation
        </p>
      ) : null}
      <div className={`grid grid-cols-4 gap-1 px-2 ${header ? 'pb-1.5' : 'py-1.5'}`}>
        {withNone(anims).map((v) => (
          <AnimationPreviewTile
            key={v ?? 'none'}
            active={anim === v}
            label={v ? animationLabel(v) : 'None'}
            frame={v ? 0.3 : 0}
            onClick={() => onSet(v)}
          >
            {glyphFor(v)}
          </AnimationPreviewTile>
        ))}
      </div>
      {anim ? (
        <>
          <SpeedTiles value={speed} onSet={onSetSpeed} />
          <MenuToggleRow
            label="Repeat"
            description="Loop the animation instead of playing it once."
            checked={repeat}
            onToggle={() => onSetRepeat(!repeat)}
          />
        </>
      ) : null}
    </>
  );
}

// Bars on axes: the "Chart" (display options) category glyph.
export const ChartMenuGlyph = lucideGlyph(lucideChartColumn, MENU_ICON_PX);

// Pie slice animation tiles (docs/specs/009-elements/pie-chart.md): None + the chart animations, then Speed
// + Repeat once one is picked.
export function PieAnimTiles(props: AnimTilesProps<PieAnim>) {
  return <AnimTiles {...props} anims={PIE_ANIMS} glyphFor={(v) => <PieAnimPreview anim={v} />} />;
}
