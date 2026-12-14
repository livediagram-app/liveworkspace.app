// An editor's own search results as things Ask from Search may look through (liveworkspace/docs/specs/020-ask/ask.md
// "Ask from Search"): every row the shared editor search makes (@liveworkspace/workbench/lib/editor-search), named by
// what it is and where it is. The palette's adds are left out: they add to the canvas, they are not something to find.
import { APP_ITEMS, isAppName } from '@liveworkspace/sites';
import type { SearchAskCandidate } from './find';

/** A row of an editor's search, as the shared editor search types it, or a kind of the editor's own (liveplanner's
 *  cards), read by its name. */
export type EditorSearchRow = {
  kind: string;
  id?: string;
  name?: string;
  label?: string;
  app?: string;
  tabId?: string;
  tabName?: string;
  elementId?: string;
  team?: { name: string };
  categoryLabel?: string;
};

const KIND: Record<string, string> = {
  shared: 'Shared With You',
  folder: 'Folder',
  team: 'Team',
  tab: 'Tab',
  element: 'Element',
  command: 'Action',
  help: 'Help Article',
  setting: 'Setting',
};

const titleCase = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * A row as a thing to find; null for a palette add. `libraryKind` is the editor's own file kind and its noun
 * (`{ kind: 'document', noun: 'Canvas' }`), so its files and the index's items share one key and are sent once.
 */
export function editorCandidate<R extends EditorSearchRow>(
  row: R,
  libraryKind: { kind: string; noun: string },
  open: (row: R) => void,
): SearchAskCandidate | null {
  if (row.kind === 'palette') return null;
  const label = row.label ?? row.name ?? 'Untitled';
  const go = () => open(row);
  if (row.kind === 'element')
    return {
      key: `element:${row.tabId}:${row.elementId}`,
      label,
      kind: KIND.element!,
      hint: `on ${row.tabName}`,
      open: go,
    };
  const item = row.kind === libraryKind.kind || row.kind === 'workspace' || row.kind === 'shared';
  const kind =
    row.kind === libraryKind.kind
      ? libraryKind.noun
      : row.kind === 'workspace' && row.app && isAppName(row.app)
        ? APP_ITEMS[row.app].noun
        : (KIND[row.kind] ?? titleCase(row.kind));
  const hint = row.team
    ? `in ${row.team.name}`
    : row.kind === 'setting' && row.categoryLabel
      ? `in ${row.categoryLabel}`
      : undefined;
  return {
    key: item ? `item:${row.id}` : `${row.kind}:${row.id ?? label}`,
    label,
    kind,
    ...(hint ? { hint } : {}),
    open: go,
  };
}

/** Every row of an editor's result groups as things to find, palette adds left out. */
export function editorCandidates<R extends EditorSearchRow>(
  groups: readonly { items: readonly R[] }[],
  libraryKind: { kind: string; noun: string },
  open: (row: R) => void,
): SearchAskCandidate[] {
  const out: SearchAskCandidate[] = [];
  for (const group of groups)
    for (const row of group.items) {
      const c = editorCandidate(row, libraryKind, open);
      if (c) out.push(c);
    }
  return out;
}
