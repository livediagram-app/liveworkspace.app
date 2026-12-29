'use client';
// Shape and Motion (docs/specs/030-site/theme-studio.md "Shape and Motion"): the corners as three tiles, each drawing a
// card and a button in that shape, and the motion. Motion plays on the published site and in Preview only.
import { SegmentedToggle } from '@livesites/ui';
import {
  MOTION_LABELS,
  SHAPE_LABELS,
  SHAPE_RADII,
  THEME_MOTIONS,
  THEME_SHAPES,
  type SiteTheme,
  type ThemeMotion,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { editTheme } from './theme-studio-helpers';

const MOTION_HINTS: Record<ThemeMotion, string> = {
  none: 'Sections stay still',
  calm: 'Sections rise in slowly',
  lively: 'Sections spring in',
  snappy: 'Sections arrive quickly',
};

export function ShapeMotionSection({
  theme,
  setTheme,
}: {
  theme: SiteTheme;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const p = theme.palette;
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">Corners</p>
        <div role="group" aria-label="Corners" className="grid grid-cols-3 gap-2">
          {THEME_SHAPES.map((shape) => {
            const on = theme.shape === shape;
            const r = SHAPE_RADII[shape];
            return (
              <button
                key={shape}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  if (on) return;
                  setTheme((t) => editTheme(t, { shape }));
                  track('Theme', 'Changed', 'SiteShape');
                }}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border p-2 text-xs font-medium transition-colors ${
                  on
                    ? 'border-brand-600 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-100'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  aria-hidden
                  className="flex h-12 w-full flex-col justify-end gap-1 p-1.5"
                  style={{ background: p.surface, borderRadius: Math.min(r.box, 12) }}
                >
                  <span className="block h-1 w-3/4 rounded-full" style={{ background: p.muted }} />
                  <span
                    className="block h-3 w-1/2"
                    style={{ background: p.accent, borderRadius: Math.min(r.button, 6) }}
                  />
                </span>
                {SHAPE_LABELS[shape]}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">Motion</p>
        <SegmentedToggle
          label="Motion"
          fill
          value={theme.motion}
          onChange={(motion) => {
            setTheme((t) => editTheme(t, { motion }));
            track('Theme', 'Changed', 'SiteMotion');
          }}
          options={THEME_MOTIONS.map((m) => ({
            value: m,
            label: MOTION_LABELS[m],
            description: MOTION_HINTS[m],
          }))}
        />
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          Plays on the published site and in Preview; the editor stays still.
        </p>
      </div>
    </div>
  );
}
