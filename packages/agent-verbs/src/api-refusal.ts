// The api's refusals as agents read them ("Errors that teach"): what was wrong and the next call to make, the same
// words on the CLI and the MCP. A 5xx or anything not from the api is not a refusal: the caller lets it throw.
// The words name the product's files and its MCP tools (`find_<collection>`, `restore_<noun>`).
import { ApiError, READ_ONLY_TOKEN_CODE, READ_ONLY_TOKEN_WORDS } from '@liveworkspace/api-client';
import { VerbRefusal } from './define';
import { wordOf, type AgentProduct } from './product';

export interface ApiRefusal {
  code: string;
  message: string;
}

/** Whether the api said no, so what was asked for was not made. A 5xx, like no answer at all, says nothing of that: the
 *  write may have landed before it (@liveworkspace/index-client maybeMade draws the same line). */
export const refusedOutright = (err: unknown): boolean =>
  err instanceof ApiError && err.status < 500;

// Archived's refusals (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived"), by the index's code:
// an archived file opens and changes for nobody until it is moved out (the MCP's unarchive_<noun>, the CLI's
// unarchive, or the Explorer's Bring Back); `not_owner` is an index's from before each space had an Archive; a
// file in the Trash comes back first; and a move out of Archived, or out of the Trash, of a file that is in neither
// changes nothing and says so. A product with its own refusal table (liveplanner's) spreads these into it.
export function archiveRefusalWords(
  product: Pick<AgentProduct, 'noun' | 'word'>,
): Readonly<Record<string, string>> {
  const { noun } = product;
  const word = product.word ?? noun;
  return {
    archived: `this ${word} is archived, so it can't be opened or changed. Move it out of Archived with unarchive_${noun} (or Bring Back in the Explorer) first.`,
    not_owner: `only the ${word}'s owner can archive it.`,
    trashed: `that ${word} is in the Trash: restore it with restore_${noun} first.`,
    not_archived: `that ${word} is not archived, so nothing was moved.`,
    not_trashed: `that ${word} is not in the Trash, so nothing was restored: it is already live.`,
  };
}

// A share link's refusals (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"), by the index's code. An
// agent is never to ask for the password: the person opens the link themselves.
export function shareRefusalWords(
  product: Pick<AgentProduct, 'noun' | 'word'>,
): Readonly<Record<string, string>> {
  const word = product.word ?? product.noun;
  return {
    password_required: `this ${word} is behind a share password, so it can only be opened in the browser. Never ask for the password: its owner can share it without one, or add the person to its space.`,
    domain_not_allowed: `this ${word} is shared only with people signed in at certain email domains, which can't be checked here. Open it in the browser.`,
    sign_in_required: `this ${word} is shared only with signed-in people: sign in again.`,
  };
}

export function createApiRefusal(product: Pick<AgentProduct, 'noun' | 'collection' | 'word'>) {
  const { noun, collection } = product;
  const word = product.word ?? noun;
  const BY_STATUS: Readonly<Record<number, string>> = {
    401: 'the token is not accepted: sign in again.',
    403: `you may view this ${word} but not change it (or not this part of it), or it is no longer shared with you.`,
    404: `no such ${word}, or it is not shared with you. find_${collection} lists them.`,
    410: `that ${word} is in the Trash: restore it with restore_${noun} first.`,
    413: `that is more than the ${word} can hold.`,
    // A burst past the per-token limit (docs/specs/015-api/public-api-and-tokens.md §3.5): the window is a minute.
    429: 'too many calls in the last minute (the limit is per token). Wait about a minute, then make the same call again.',
  };
  const BY_CODE: Readonly<Record<string, string>> = {
    ...archiveRefusalWords(product),
    ...shareRefusalWords(product),
    [READ_ONLY_TOKEN_CODE]: READ_ONLY_TOKEN_WORDS,
  };

  return function apiRefusalOf(err: unknown): ApiRefusal | null {
    // A refusal a shared verb words itself (an upload too large, a full gallery), said as it is.
    if (err instanceof VerbRefusal) return { code: err.code, message: err.message };
    if (!(err instanceof ApiError) || err.status >= 500) return null;
    const code = err.code ?? `http_${err.status}`;
    const coded = BY_CODE[code];
    if (coded) return { code, message: `The api refused it: ${coded}` };
    const known = BY_STATUS[err.status];
    if (known) return { code, message: `The api refused it: ${known}` };
    return { code, message: `The api refused it (${code}).` };
  };
}

// Why a delete of one of the product's files, or of one of its tabs, was refused, by the status the api answered.
export function createDeleteRefusal(product: AgentProduct) {
  const { noun, collection } = product;
  const word = wordOf(product);
  return function deleteRefusal(status: number, tab: boolean): string {
    if (status === 410) return 'It is already in the Trash (see list_trash).';
    if (status === 403)
      return tab
        ? `You may view this ${word} but not change it.`
        : `Only the owner of this ${word}, or its space, can delete it: a share link never can.`;
    if (status === 404)
      return tab
        ? `No such tab in this ${word}: read_${noun} lists its tabs.`
        : `No such ${word}, or it is not yours: find_${collection} lists them.`;
    if (tab && status === 409)
      return `A ${word} must keep at least one tab: you cannot delete the last one.`;
    return tab
      ? `The api refused it (${status}): check the ${word} and tab ids.`
      : `Check the ${word} id and that you own it.`;
  };
}

// The refusals a delete's api answers by a code of their own, which the status alone words wrongly: an archived
// file's 409 is not a last tab's, nor a read-only token's 403 a Viewer's. Said as every other tool words them
// (apiRefusalOf), so an agent is told to unarchive_<noun> or that the connection is read-only.
const DELETE_NAMED_CODES: ReadonlySet<string> = new Set([
  'archived',
  'trashed',
  'not_owner',
  READ_ONLY_TOKEN_CODE,
]);

// A refused delete (a 4xx, not yet read) as the ApiError for the product's apiRefusalOf to word, when the api named
// the refusal by one of those codes; null otherwise, so the caller words it by status (createDeleteRefusal), which
// keeps the last tab's own 409 words. Reads the body: pass a clone if the caller reads it too.
export async function namedDeleteRefusal(res: Response): Promise<ApiError | null> {
  if (res.ok || res.status >= 500) return null;
  const refused = new ApiError(res.status, await res.text().catch(() => ''));
  return refused.code && DELETE_NAMED_CODES.has(refused.code) ? refused : null;
}
