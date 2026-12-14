'use client';

// The Gantt chart's header controls (docs/specs/026-plan/plan-views.md "Scale", "Scrolling the timeline"):
// Today, the window's steps, and the scale as a pressed one of Month, Quarter and Year; in a header under 26rem (a phone,
// a narrow Dashboard slot) the scale is one Scale menu naming the current one, so every control stays in reach. Filling
// its tab on a phone (the top row it shares with the menu box) the steps go too: dragging the timeline pans it.
import { GANTT_SCALES, GANTT_SCALE_LABELS, type GanttScale } from '@liveplanner/items';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@liveplanner/ui';
import { track } from '@/lib/telemetry';
import type { PlanPalette } from '../plan-palette';
import { ViewStepButton } from './view-frame';
import type { useGanttWindow } from './useGanttWindow';

// Under 26rem in the phone's top row (CanvasCover's data-shared-row): the steps give way to Today and the Scale menu.
const BAND_PHONE_HIDDEN = '@max-[26rem]/view-head:[[data-shared-row]_&]:hidden';

export function GanttScaleControls({
  timeline,
  palette,
}: {
  timeline: ReturnType<typeof useGanttWindow>;
  palette: PlanPalette;
}) {
  const pick = (s: GanttScale) => {
    if (timeline.scale === s) return;
    timeline.setScale(s);
    track('Plan', 'Changed', 'GanttScale');
  };
  return (
    <>
      <ViewStepButton label="Today" onPress={timeline.today} palette={palette}>
        Today
      </ViewStepButton>
      <ViewStepButton
        label="Earlier"
        onPress={() => timeline.step(-1)}
        palette={palette}
        className={BAND_PHONE_HIDDEN}
      >
        <ChevronLeftIcon size={14} />
      </ViewStepButton>
      <ViewStepButton
        label="Later"
        onPress={() => timeline.step(1)}
        palette={palette}
        className={BAND_PHONE_HIDDEN}
      >
        <ChevronRightIcon size={14} />
      </ViewStepButton>
      <span
        role="group"
        aria-label="Scale"
        className="ml-1 hidden items-center gap-0.5 rounded-lg p-0.5 @[26rem]/view-head:flex"
        style={{ boxShadow: `inset 0 0 0 1px ${palette.border}` }}
      >
        {GANTT_SCALES.map((s) => (
          <ViewStepButton
            key={s}
            label={GANTT_SCALE_LABELS[s]}
            active={timeline.scale === s}
            palette={palette}
            onPress={() => pick(s)}
          >
            {GANTT_SCALE_LABELS[s]}
          </ViewStepButton>
        ))}
      </span>
      {/* A native select (the phone's own picker), invisible over its label: a visible one takes the 16 px every
          phone field is given against iOS's focus zoom (globals.css), too big for this header. */}
      <span
        className="relative ml-1 flex h-6 shrink-0 items-center gap-0.5 rounded-md pl-2 pr-1 text-[11px] font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 @[26rem]/view-head:hidden"
        style={{ boxShadow: `inset 0 0 0 1px ${palette.border}`, color: palette.text }}
      >
        {GANTT_SCALE_LABELS[timeline.scale]}
        <span aria-hidden className="flex" style={{ color: palette.muted }}>
          <ChevronDownIcon size={12} />
        </span>
        <select
          aria-label="Scale"
          value={timeline.scale}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => pick(e.target.value as GanttScale)}
          className="absolute inset-0 cursor-pointer appearance-none opacity-0"
        >
          {GANTT_SCALES.map((s) => (
            <option key={s} value={s}>
              {GANTT_SCALE_LABELS[s]}
            </option>
          ))}
        </select>
      </span>
    </>
  );
}
