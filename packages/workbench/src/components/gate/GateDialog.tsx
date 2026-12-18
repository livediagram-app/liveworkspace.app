'use client';

import { useId, useState } from 'react';
import { Dialog } from '../dialogs/Dialog';
import { GateScreen, type GateScreenProps } from './GateScreen';

export type GateDialogProps = Omit<
  GateScreenProps,
  'onClose' | 'titleId' | 'underHandle' | 'layout'
> & {
  onClose: () => void;
};

// The Sync or Sign In screen as a dialog (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md): 820px and
// split on a desktop, the phone drawer on a phone, drawn inside Tools when Tools opened it. While a sync runs nothing
// closes it: Not Now is held, and the close, Escape, the backdrop and a phone sheet's swipe do nothing. Whoever opened
// it swaps it for what asked as the item stops being offline.
export function GateDialog({ onClose, onBusyChange, ...screen }: GateDialogProps) {
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  return (
    <Dialog
      open
      onClose={onClose}
      beforeClose={() => !busy}
      closeOnEscape={!busy}
      titleId={titleId}
      size="split"
      phoneSheet
      modal
      className="sm:!rounded-[24px]"
    >
      <GateScreen
        {...screen}
        titleId={titleId}
        onClose={onClose}
        underHandle
        onBusyChange={(next) => {
          setBusy(next);
          onBusyChange?.(next);
        }}
      />
    </Dialog>
  );
}
