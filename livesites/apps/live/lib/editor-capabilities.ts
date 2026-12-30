// What this session may do in the editor (docs/specs/013-workspace/share-roles.md; blueprint "Editor state").
// Presentation only: the server is the rule, so a flag here decides what renders and what a gesture starts,
// never what is allowed. An Editor holds every flag; a Viewer none; a Participant the content ones.
//
// `isReadOnly` stays true for a Participant, so every structural gate in the editor stays shut without a change.

import type { AccessLevel } from '@livesites/api-schema';

type EditorCapabilities = {
  level: AccessLevel;
  // Take part in the room: comment.
  takePart: boolean;
  // Holds what the room asks of anyone who adds something of their own.
  addContent: boolean;
};

export function resolveEditorCapabilities(input: {
  // The effective level: a preview reads as view.
  level: AccessLevel;
  // This Participant's adder key, from its room ticket; null until one is held.
  adderKey: string | null;
}): EditorCapabilities {
  const { level, adderKey } = input;
  return {
    level,
    takePart: level !== 'view',
    // Nothing added without a key could be proven the Participant's later, so the room refuses it (SR5).
    addContent: level === 'edit' || (level === 'participate' && adderKey !== null),
  };
}
