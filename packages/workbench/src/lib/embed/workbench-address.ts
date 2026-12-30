// The workbench page's address (each product's docs/specs/013-workspace/workbench-embeds.md "The handoff", blueprint
// "The workbench page" step 1, "The workspace frame"): `/embed/workbench?d=<itemId>#ticket=<ticket>` for the
// item scope, `/embed/workbench/explorer[/folder/<id>]#ticket=<ticket>` for the workspace scope. The ticket is
// read from the fragment and the fragment cleared before any request, so it never outlives the page load in the
// address bar, the history or a reload. The page the address names is the scope its session must carry.
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type { WorkbenchAddressOf } from './workbench-machine';

type Address = Pick<Location, 'hash' | 'pathname' | 'search'>;
type AddressHistory = Pick<History, 'replaceState'>;

const ITEM_PAGE = '/embed/workbench';

export function createWorkbenchAddress<Noun extends string>({
  noun,
  ticketPattern,
  itemPages = [],
}: {
  noun: Noun;
  ticketPattern: RegExp;
  /** Other pages of the item scope, besides `/embed/workbench`. */
  itemPages?: readonly string[];
}) {
  function addressOf(location: Pick<Location, 'pathname' | 'search'>): WorkbenchAddressOf<Noun> {
    const path = withoutTrailingSlashes(location.pathname);
    const itemPage = path === ITEM_PAGE || itemPages.includes(path);
    return {
      scope: itemPage ? noun : 'workspace',
      [`${noun}Id`]: itemPage ? new URLSearchParams(location.search).get('d') : null,
    } as WorkbenchAddressOf<Noun>;
  }

  function takeTicketFromAddress(
    location: Address,
    history: AddressHistory,
  ): { ticket: string | null } & WorkbenchAddressOf<Noun> {
    const address = addressOf(location);
    if (!location.hash) return { ticket: null, ...address };
    const raw = new URLSearchParams(location.hash.slice(1)).get('ticket');
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    const ticket = raw !== null && ticketPattern.test(raw) ? raw : null;
    return { ticket, ...address };
  }

  return { addressOf, takeTicketFromAddress };
}
