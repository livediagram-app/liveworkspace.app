'use client';

import { SegmentedToggle, type SegmentedOption } from '@liveworkspace/ui';

// The side switch of a gallery with sides (docs/specs/008-canvas/canvas-and-palette.md "Shapes category"), beside its
// search box; the Icons category's sides are a Browse dropdown instead. Its group is named "Browse". On a phone it
// takes its own full-width row under the search (the browse's header wraps), its segments even, so the search keeps
// its whole width.
export function PaletteSideSwitch<S extends string>({
  value,
  onChange,
  options,
}: {
  value: S;
  onChange: (side: S) => void;
  options: readonly SegmentedOption<S>[];
}) {
  return (
    <SegmentedToggle
      label="Browse"
      value={value}
      onChange={onChange}
      options={options}
      className="shrink-0 max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&>*]:basis-0 max-sm:[&_button]:w-full"
    />
  );
}
