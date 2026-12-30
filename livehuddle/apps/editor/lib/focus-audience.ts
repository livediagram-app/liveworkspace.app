// Bring Focus (docs/specs/012-collaboration/bring-focus.md): the rule for "is this view already looking at that?" is
// the workbench's (lib/focus-audience.ts), one copy for every editor; what the presser is told is said here.
import type { FocusPressOutcome } from '@liveworkspace/workbench/lib/focus-audience';

export { focusPressOutcome, viewIsCentredOn } from '@liveworkspace/workbench/lib/focus-audience';

export const FOCUS_PRESS_MESSAGE: Record<FocusPressOutcome, string> = {
  alone: 'Nobody else is in this space right now',
  // Pressing twice is normal (to catch a latecomer, or because half the room
  // said no), and the people who came are deliberately not asked again. Saying
  // "nobody is here" to a presser looking at a row of avatars reads as the
  // feature being broken, which is how this message came to exist.
  'already-there': 'Everyone else is already looking at it',
  asked: 'Asked everyone else to look here',
};
