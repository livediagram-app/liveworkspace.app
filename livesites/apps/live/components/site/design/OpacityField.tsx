'use client';
// Opacity as a slider (site-editor.md "Right panel", Visibility and Background): 0% to 100% in steps of 10, its step
// read out in the label row, set at the breakpoint shown with its dot and Reset to Desktop. One field for a node's
// own Opacity and a background picture's, so both read and move the same.
import type { NodeProps } from '@livesites/design/site';
import type { PropEditor } from '../SiteDesignPanel';
import { Field } from './fields';
import { StepSlider, stepReadout } from './StepSlider';

/** The slider's steps, in per cent. */
export const OPACITIES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;
const STEPS = OPACITIES.map((v) => ({ value: v, label: `${v}%` }));

/** The step nearest a stored opacity (one set by an agent need not be a step); absent is full. */
export const nearestOpacity = (v: number | undefined): number =>
  v === undefined
    ? 100
    : OPACITIES.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best), 100);

export function OpacityField({
  editor,
  k,
  label,
}: {
  editor: PropEditor;
  k: Extract<keyof NodeProps, 'opacity' | 'bgOpacity'>;
  label: string;
}) {
  const value = nearestOpacity(editor.props[k]);
  return (
    <Field label={label} k={k} editor={editor} readout={stepReadout(STEPS, value)}>
      <StepSlider
        label={label}
        value={value}
        steps={STEPS}
        // Full is the default: written as none at Desktop, so a node never carries a 100 it does not need.
        onChange={(v) => {
          const pct = v === 100 && editor.bp === 'desktop' ? undefined : v;
          editor.set(k === 'opacity' ? { opacity: pct } : { bgOpacity: pct });
        }}
      />
    </Field>
  );
}
