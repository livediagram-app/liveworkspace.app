'use client';

import { useContext } from 'react';
import { createColourPicker } from '@liveworkspace/workbench/components/colour/ColourPicker';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { useBrandColourGroup } from './useBrandColourGroup';
import { useThemeColours } from './useThemeColours';

export type { ColourPickerProps } from '@liveworkspace/workbench/components/colour/ColourPicker';

// The one control every surface chooses a colour with (docs/specs/004-interface-design/colour-picker.md), shared by
// the editors and bound to this one's theme and custom colours.
export const ColourPicker = createColourPicker({
  useThemeColours,
  useAddCustomColour: () => useContext(EditorContext)?.addCustomColour,
  useBrandColourGroup,
  previewsFirstFocus: false,
  startsOnSwatch: false,
});
