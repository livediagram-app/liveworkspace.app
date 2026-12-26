// A tab restyled (docs/specs/015-api/mcp-server.md §4.9f, docs/specs/015-api/cli.md "Commands"): what the MCP's
// style_document and the CLI's `tab style` share. The theme, finish and font given are checked before the first
// write, a look ("style") fills what they leave out, and each tab is one `style` changeset.

import type { ChangesetStyleBody } from '@livediagram/api-schema';
import { diagramLookById, pickLook, styleIssue, tabStyleIssue } from '@livediagram/document';

type StyleAsked = { theme?: string; finish?: string; font?: string; style?: string };

const PLURAL = { theme: 'themes', finish: 'finishes', font: 'fonts' } as const;

/** The theme, finish and font a call names, as a `style` changeset body: only the ones given. */
export function styleGiven(asked: StyleAsked): ChangesetStyleBody {
  return {
    ...(asked.theme !== undefined ? { theme: asked.theme } : {}),
    ...(asked.finish !== undefined ? { finish: asked.finish as ChangesetStyleBody['finish'] } : {}),
    ...(asked.font !== undefined ? { font: asked.font } : {}),
  };
}

/** What is wrong with a restyle before anything is written, in words; null when it can go ahead. */
export function restyleIssue(asked: StyleAsked): string | null {
  const given = styleGiven(asked);
  if (Object.keys(given).length === 0 && asked.style === undefined)
    return 'Give at least one of "theme", "finish", "font" or "style".';
  const unknownStyle = styleIssue(asked.style);
  if (unknownStyle) return unknownStyle;
  const issue = tabStyleIssue(given);
  if (!issue) return null;
  return `Unknown ${issue.field} "${String(given[issue.field])}". Valid ${PLURAL[issue.field]}: ${issue.valid.join(', ')}.`;
}

/** The style a look sets, the parts given beside it winning; "auto" reads the tab's own elements for the look. */
export async function withLook(
  given: ChangesetStyleBody,
  style: string,
  elements: () => Promise<readonly unknown[]>,
  name: string,
): Promise<ChangesetStyleBody> {
  const look =
    style === 'auto'
      ? pickLook(undefined, [{ name, elements: await elements() }]).look
      : diagramLookById(style)!;
  return {
    theme: given.theme ?? look.theme,
    finish: given.finish ?? look.finish,
    ...((given.font ?? look.font) ? { font: given.font ?? look.font } : {}),
  };
}

type StyledTab = { id: string; name: string; connection?: unknown; outOfScope?: boolean };

// The tab `tabId` names (`pick` finds it among the tabs, or answers undefined), or every tab that is the document's
// own: a connected tab stands for another item, and a tab outside a scoped grant cannot be written. A string is the
// refusal.
export function targetTabs<T extends StyledTab>(
  tabs: readonly T[],
  tabId: string | undefined,
  pick: (tabs: readonly T[], tabId: string) => T | undefined,
): readonly T[] | string {
  if (tabId === undefined) {
    const own = tabs.filter((t) => !t.connection && !t.outOfScope);
    return own.length ? own : 'That document has no tabs to restyle.';
  }
  const tab = pick(tabs, tabId);
  if (tab) return [tab];
  return `No tab "${tabId}" in this document. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`;
}

/** `Restyled tab "Flow": theme forest, finish sketch.` */
export function restyledLine(name: string, style: ChangesetStyleBody): string {
  const parts = (['theme', 'finish', 'font'] as const)
    .filter((key) => style[key] !== undefined)
    .map((key) => `${key} ${style[key]}`);
  return `Restyled tab "${name}": ${parts.join(', ')}.`;
}
