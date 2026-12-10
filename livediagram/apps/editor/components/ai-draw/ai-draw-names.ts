// The names a written Draw with AI create gives (docs/specs/024-agents/ai-drawing.md "Naming"; blueprint ai-drawing.md
// "The editor"): its title names the canvas while it still has a blank's default name, and the tab it drew on while
// that still has its default `Tab N`; a name a person set is never replaced. The turn's Undo puts each name back
// unless someone renamed it since. Pure.
import { isUntitledName } from '@livediagram/api-schema';
import { truncateName } from '@livediagram/document';
import type { AiChangeLine } from '@liveworkspace/ask/ai-turns';

/** A tab's default name, as a first label's auto-name reads it (docs/specs/006-document/document-structure.md). */
const DEFAULT_TAB_NAME = /^Tab \d+$/;

export type AiDrawRename = { from: string; to: string };
/** What a written create named: the canvas, the tab, either or neither. */
export type AiDrawNames = { document?: AiDrawRename; tab?: AiDrawRename };

/** The names a create's title gives: the canvas's while untitled, the tab's (null: missing or connected) while `Tab N`. */
export function namesToGive(input: {
  title: string | undefined;
  documentName: string;
  tabName: string | null;
}): AiDrawNames {
  const to = input.title ? truncateName(input.title) : '';
  if (!to) return {};
  const names: AiDrawNames = {};
  if (isUntitledName(input.documentName) && input.documentName !== to)
    names.document = { from: input.documentName, to };
  if (input.tabName !== null && DEFAULT_TAB_NAME.test(input.tabName) && input.tabName !== to)
    names.tab = { from: input.tabName, to };
  return names;
}

/** What Undo puts back: each name the create gave that still reads as it gave it (someone's later rename stays). */
export function namesToRestore(
  named: AiDrawNames,
  now: { documentName: string; tabName: string | null },
): AiDrawNames {
  const back: AiDrawNames = {};
  if (named.document && now.documentName === named.document.to)
    back.document = { from: named.document.to, to: named.document.from };
  if (named.tab && now.tabName === named.tab.to)
    back.tab = { from: named.tab.to, to: named.tab.from };
  return back;
}

/** The Changes box's lines for what was named. */
export function namedLines(named: AiDrawNames): AiChangeLine[] {
  const lines: AiChangeLine[] = [];
  if (named.document) lines.push({ text: `Named the canvas “${named.document.to}”`, ok: true });
  if (named.tab) lines.push({ text: `Named the tab “${named.tab.to}”`, ok: true });
  return lines;
}
