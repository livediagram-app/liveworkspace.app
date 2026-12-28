'use client';

// Send To's row in the element menu and the selection menu (liveworkspace/docs/specs/004-index/send-to.md "Where it
// is"): a category that opens a dialog, in the menu's collaboration group, right after Resources (the selection menu's
// last, in a group of its own). Drawn while the editor's host offers Send To; the selection is read as it is pressed,
// and the menu closes before the dialog opens.
import { MenuGroupSeparator } from '../primitives/PortalMenu';
import { MenuDialogSection } from '../primitives/MenuDialogSection';
import { canSendToHere, openSendTo, type SendToAsk } from './send-to-entry';
import { useSendReady } from '../send-to-plan/send-ready';
import { SendToGlyph } from './send-to-icons';

export function SendToMenuRow({
  ask,
  onClose,
  group = false,
  flush = false,
}: {
  ask: () => SendToAsk;
  // Closes the menu the row sits in.
  onClose: () => void;
  // A group of its own: a separator above it (the selection menu), and then no hairline of its own, so exactly one rule
  // sits above it (Work Tracker 1676).
  group?: boolean;
  // Right under Resources in an element's menu: no hairline between the two (Thomas, 2026-12-18).
  flush?: boolean;
}) {
  if (!useSendReady(canSendToHere)) return null;
  return (
    <>
      {group ? <MenuGroupSeparator /> : null}
      <MenuDialogSection
        title="Send To"
        icon={<SendToGlyph />}
        flush={group || flush}
        onOpen={() => {
          const asked = ask();
          onClose();
          openSendTo(asked);
        }}
      />
    </>
  );
}
