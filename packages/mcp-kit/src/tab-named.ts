// The tab a tool's `tabId` argument means (each product's docs/specs/015-api/mcp-server.md "A tab by its name"): its
// id, or its name when exactly one tab has it. A caller that made the tabs knows them by name, and an unknown id was
// already refused with every tab's name beside its id, a call spent to learn what the name said. The name is read by
// @liveworkspace/agent-verbs/tab-named, which the verbs both doors run share.

import { defaultTabOf, tabIdNamed } from '@liveworkspace/agent-verbs/tab-named';
import { ToolInputError } from './tool-result';

export { defaultTabOf, tabIdNamed };

type NamedTab = { readonly id: string; readonly name: string };

const noSuchTab = (given: string, tabs: readonly NamedTab[], word: string) =>
  `No tab "${given}" in this ${word}. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`;

/**
 * A call to a tab route (renaming a tab) for the tab `given` names. It is tried as given first, so an id costs
 * nothing more. When the route answers its bare 404 (`isNotFound`), the file's tabs are read: a name one tab alone
 * has makes the call again with that tab's id; a name or id no tab has is a ToolInputError naming the tabs, since the
 * 404 alone reads as "no such file". The 404 stands when the file cannot be read (then the file is what is missing)
 * or does hold `given`.
 */
export async function callOnTabNamed<T>(
  given: string,
  call: (tabId: string) => Promise<T>,
  readTabs: () => Promise<readonly NamedTab[]>,
  word: string,
  isNotFound: (err: unknown) => boolean,
): Promise<{ tabId: string; result: T }> {
  try {
    return { tabId: given, result: await call(given) };
  } catch (err) {
    if (!isNotFound(err)) throw err;
    let tabs: readonly NamedTab[];
    try {
      tabs = await readTabs();
    } catch {
      throw err;
    }
    const named = tabIdNamed(tabs, given);
    if (named !== undefined && named !== given) return { tabId: named, result: await call(named) };
    if (named === undefined) throw new ToolInputError(noSuchTab(given, tabs, word));
    throw err;
  }
}
