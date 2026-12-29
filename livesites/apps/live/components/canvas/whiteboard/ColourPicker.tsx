'use client';

// A marker's colour (docs/specs/023-draw-mode/drawing-tools.md "The colour picker"): the one colour
// picker (docs/specs/004-interface-design/colour-picker.md) with the strong standard colours by
// name, each in its version for the board, Custom colours from the site, and + with the
// hard-to-see warning. Ink is the pen's null colour.
import { INK_PEN_COLOUR, type Appearance, type PenColour } from '@livesites/design';
import { ColourPicker as Picker } from '@/components/colour/ColourPicker';
import { standardGroup } from '@liveworkspace/workbench/components/colour/colour-options';
import { useSiteColours } from '@/hooks/ui/useSiteColours';

export function ColourPicker({
  value,
  board,
  onPick,
}: {
  // The colour in force: null is the ink.
  value: PenColour | null;
  board: Appearance;
  onPick: (colour: PenColour | null) => void;
}) {
  const yours = useSiteColours();
  return (
    <Picker
      label="Marker colour"
      value={value ?? INK_PEN_COLOUR}
      standard={[standardGroup('strong', board, 'name')]}
      yours={yours}
      boardWarning
      onPick={(id) => onPick(id === INK_PEN_COLOUR ? null : id)}
    />
  );
}
