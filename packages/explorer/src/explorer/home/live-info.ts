// Who is live in an item, as Home's dashboard words it (one-explorer.md "Live Now"): what HomeDashboard needs up
// front, apart from HomeItem.tsx, whose cards (and the rows and menus they draw with) load with Home's widgets, so they
// stay out of the Explorer's first load (Work Tracker 1791).

import type { ItemEditor } from '@liveworkspace/index-client';
import { agentForPerson } from '@liveworkspace/ui/agent-for-person';

/** What makes an item live on Home: people in its call now, or someone else's (or an agent's) edit within Live Now's
 *  window: who, as the words say it, and the face to show (none for the person's own). */
export type LiveInfo =
  | { kind: 'call'; people: number; names: string[]; link: string }
  | { kind: 'edited'; name: string | null; face: string | null; at: number };

/**
 * Who last edited, as Live Now's row, Continue and the Live mark say it (one-explorer.md "Live Now"): the person ("Bob
 * Ito", "You"), an agent for its person ("Claude Code for you", "Claude Code for Bob Ito"), or "Someone" while the
 * name is unknown; and the face to show, never the reader's own.
 */
export function editorWords(
  editor: ItemEditor,
  viewerId: string | null,
): { who: string; face: string | null; mine: boolean } {
  const mine = editor.id !== null && editor.id === viewerId;
  const who = editor.agent
    ? agentForPerson(editor.agent, mine ? 'you' : editor.name)
    : mine
      ? 'You'
      : (editor.name ?? 'Someone');
  return { who, face: mine ? null : editor.name, mine };
}
