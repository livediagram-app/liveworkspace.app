// The next step a page answer names (docs/specs/030-knowledgebase/ai-editing.md "For agents"): write_page where the
// knowledgebase's AI Editing lets this connection change the page directly, suggest_edit where it does not.

// What a page an agent made is, and how to change it next, as the knowledgebase's AI Editing has it (ai-editing.md
// "For agents"; owner 2026-12-07, Work Tracker 1625). The page is live at once: nothing waits for a person, so the
// answer never asks the agent to tell the user it needs review. Its verification status is said as that, never as a
// draft. An api from before `aiWrite` reads as no direct write, the safe side.
export function createdNext(verified: 'never-verified' | 'off', directWrite: boolean): string {
  const status =
    verified === 'off'
      ? 'The page is live: this knowledgebase does not verify pages.'
      : 'The page is live. Its verification status is never-verified until a person verifies it.';
  return `${status} read_page reads it back; ${changeNext(directWrite, 'it')}`;
}

/** The tool that changes a page next: write_page where AI Editing lets this connection, else suggest_edit. */
export function changeNext(directWrite: boolean, what: string): string {
  return directWrite
    ? `write_page changes ${what} directly (AI Editing allows it here).`
    : `suggest_edit proposes a change to ${what}, for a person to accept.`;
}
