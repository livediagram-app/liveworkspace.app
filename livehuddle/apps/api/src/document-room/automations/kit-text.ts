// The Space's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text: one tab's, or every tab's under its name until the model's
// window is full) over the outline view the api already serves agents (docs/specs/024-agents/document-views.md). The
// Suggestion Box's notes are never read here: they reach no tab, API or agent read
// (docs/specs/009-elements/team-pieces.md "Suggestion Box").
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText } from '@liveworkspace/api-kit/room/automations/kit-text';
import { renderView } from '@livehuddle/document-views';
import { getTab } from '../../db/tabs';
import type { DocumentEnv, TabDTO } from '../../types';
import { readDocumentTabs } from '../document-content';

function outlineOf(tab: TabDTO, tabIds: readonly string[]): string {
  const rendered = renderView({ view: 'outline' }, tab, {
    rev: tab.rev,
    tabIds: [...tabIds],
    selected: null,
  });
  const outline = rendered.ok ? rendered.text : '';
  const notes = noticeNotesText(tab);
  return notes
    ? `What the meeting wrote on the Notice Board:\n${notes}\n\nThe room:\n${outline}`
    : outline;
}

/** The tab's Notice Board notes, a line each, boards top to bottom: what a meeting wrote down. The outline view
 * leaves them out, so a summary of the room would otherwise describe only its furniture; they go first, as what the
 * room is for. */
export function noticeNotesText(tab: TabDTO): string {
  const elements = (tab.elements ?? []) as Array<Record<string, unknown>>;
  return elements
    .filter((e) => e.type === 'shape' && e.shape === 'notice-board' && Array.isArray(e.noticeNotes))
    .sort(
      (a, b) => (Number(a.y) || 0) - (Number(b.y) || 0) || (Number(a.x) || 0) - (Number(b.x) || 0),
    )
    .flatMap((board) => board.noticeNotes as unknown[])
    .map((note) => {
      if (!note || typeof note !== 'object') return '';
      const { title, text } = note as { title?: unknown; text?: unknown };
      const head = typeof title === 'string' ? title.trim() : '';
      const body = typeof text === 'string' ? text.trim() : '';
      return head && body ? `${head}: ${body}` : head || body;
    })
    .filter(Boolean)
    .map((line) => `- ${line}`)
    .join('\n');
}

/** One tab's outline, or the whole Space's: each tab under its name, until the model's window is full. */
export const documentText = (
  env: DocumentEnv,
  documentId: string,
  tabId?: string,
): Promise<string> =>
  itemText<TabDTO>(
    {
      tabs: () => readDocumentTabs(env, documentId),
      tab: (id) => getTab(env, documentId, id),
      render: outlineOf,
      max: AI_SUMMARISE_TEXT_MAX,
    },
    tabId,
  );
