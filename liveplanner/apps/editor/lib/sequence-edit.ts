import type { Element } from '@liveplanner/project';
import type { EditorCapabilities } from '@/lib/editor-capabilities';

// Who may edit a sequence diagram (docs/specs/009-elements/sequence-diagram.md "Share roles"): an Editor, on a diagram
// that is not locked: its rows reshape the board, which a Participant never does, so this reads the session's level
// rather than `isReadOnly` (true for a Participant too, but for a different reason). The double-click, the menu's Edit
// Sequence and the dialog all ask this one question.
export function canEditSequence(can: Pick<EditorCapabilities, 'level'>, el: Element): boolean {
  return can.level === 'edit' && (el as { locked?: boolean }).locked !== true;
}
