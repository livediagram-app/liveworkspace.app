'use client';

import { FocusInviteDialog } from '@liveworkspace/workbench/components/dialogs/FocusInviteDialog';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

// Bring Focus (docs/specs/012-collaboration/bring-focus.md "The invitation, not the yank"): somebody else's press,
// as the workbench's dialog, named from the presence this screen holds. Asked of every role: looking changes nothing.
export function FocusInviteHost() {
  const { focusInvite, livePresence } = useEditorContext();
  const from = focusInvite.invite
    ? (livePresence.find((p) => p.id === focusInvite.invite!.from)?.name ?? 'Someone')
    : null;
  return (
    <FocusInviteDialog
      from={from}
      onAccept={focusInvite.acceptFocus}
      onDismiss={focusInvite.dismissFocus}
      help={<HelpArticleLink article="planBringEveryoneHere" variant="header" />}
    />
  );
}
