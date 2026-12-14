'use client';

// The gallery picker (@liveworkspace/ui/tile-picker, shared with the Explorer's Add Widget) as an editor opens it: in
// the editor's modal-guarded dialog, so the editor's window-level shortcuts and paste go quiet while it is up. Add an
// Action, Pick a Trigger and the form builder's Add a Question open it from here.

import type { ComponentProps } from 'react';
import { TilePicker as SharedTilePicker } from '@liveworkspace/ui/tile-picker';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';

export type { PickerSection, PickerTile, PickerTileState } from '@liveworkspace/ui/tile-picker';

type Props<K extends string> = Omit<ComponentProps<typeof SharedTilePicker<K>>, 'dialog'>;

export function TilePicker<K extends string>(props: Props<K>) {
  return <SharedTilePicker<K> {...props} dialog={Dialog} />;
}
