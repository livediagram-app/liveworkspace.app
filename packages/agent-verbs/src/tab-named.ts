// The tab a `tabId` argument means (each product's docs/specs/015-api/mcp-server.md "A tab by its name"): its id, or
// its name when exactly one tab has it. A caller that made the tabs knows them by name, and an unknown id was already
// refused with every tab's name beside its id, a call spent to learn what the name said. Shared by the MCP tools
// (@liveworkspace/mcp-kit/tab-named) and the verbs both doors run (change_pages, add_sheet, add_board).

type ReachableTab = { readonly outOfScope?: boolean; readonly connection?: unknown };

/** The tab a call acts on when it names none: the file's first tab the caller reaches, past a connected tab, which
 *  stands for another file and holds nothing here. A file of connected tabs alone answers its first. */
export const defaultTabOf = <T extends ReachableTab>(tabs: readonly T[]): T | undefined =>
  tabs.find((t) => !t.outOfScope && !t.connection) ?? tabs.find((t) => !t.outOfScope);

type NamedTab = { readonly id: string; readonly name: string; readonly outOfScope?: boolean };

/** The id of the tab `given` names, by id first, else by a name one tab alone has (any case); undefined for none. A tab
 *  outside the one a tab's own share link opens is none, like one that does not exist. */
export function tabIdNamed(tabs: readonly NamedTab[], given: string): string | undefined {
  const reachable = tabs.filter((t) => !t.outOfScope);
  if (reachable.some((t) => t.id === given)) return given;
  const key = given.trim().toLowerCase();
  const named = reachable.filter((t) => t.name.trim().toLowerCase() === key);
  return named.length === 1 ? named[0]!.id : undefined;
}
