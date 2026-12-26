// Shift+A, the Arrow tool's key that a selected label never takes (docs/specs/008-canvas/canvas-and-palette.md
// "Type-to-edit", Work Tracker 1993). Plain A on a selected shape types "a" into its label, as every printable key
// does; Shift+A arms the Arrow tool instead, so with a shape selected it starts click-to-connect from that shape.
// One definition for every editor with the Arrow tool, so the chord cannot drift between them.

export type ConnectArrowKeyLike = {
  key: string;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
};

/** Shift+A with no other modifier. Matched on the character, as the other letter keys are, so it follows the
 *  person's layout (A on AZERTY sits where Q is); Caps Lock with Shift reports `a`, which counts too. */
export function isConnectArrowKey(e: ConnectArrowKeyLike): boolean {
  return e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'a';
}
