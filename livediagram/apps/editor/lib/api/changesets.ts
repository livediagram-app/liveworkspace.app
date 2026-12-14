// Agent changesets from the editor (docs/specs/024-agents/agent-changesets.md "In the editor"): the
// toast's Undo is a revert, the same route an agent or the CLI calls.
import {
  CLIENT_HEADER,
  type ChangesetBeforeResponse,
  type ChangesetSummary,
  type RevertResponse,
} from '@livediagram/api-schema';
import { hasCaller } from '@liveworkspace/workbench/lib/api/core';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';

export async function apiRevertChangeset(
  ownerId: string,
  documentId: string,
  changesetId: string,
  shareCode: string | null,
): Promise<RevertResponse> {
  const res = await apiFetch(
    `${API_BASE}/documents/${documentId}/changesets/${encodeURIComponent(changesetId)}/revert`,
    {
      method: 'POST',
      // Counted as the editor's front door in the Agent telemetry (CS25).
      headers: await apiHeaders(ownerId, {
        share: shareCode,
        extra: { [CLIENT_HEADER]: 'editor' },
      }),
    },
  );
  return expectOk<RevertResponse>(res, 'revert changeset');
}

// The document's newest changesets (CHANGESET_LIST_DEFAULT of them), for the editor's check on joining
// its room (one that landed between the tab load and the join was never relayed to it), History's change pins and
// Compare Versions' points (`tab`: one tab's alone).
export async function apiListChangesets(
  ownerId: string,
  documentId: string,
  shareCode: string | null,
  opts: { tab?: string } = {},
): Promise<ChangesetSummary[]> {
  const query = opts.tab ? `?tab=${encodeURIComponent(opts.tab)}` : '';
  const headers = await apiHeaders(ownerId, { share: shareCode });
  // A link visitor with no identity reads the Space's tab with its share code and nothing more: the history needs a
  // caller, so it is not asked for (the api would answer 400), and the join check has nothing to catch up on.
  if (!hasCaller(headers)) return [];
  const res = await apiFetch(`${API_BASE}/documents/${documentId}/changesets${query}`, { headers });
  return (await expectOk<{ changesets: ChangesetSummary[] }>(res, 'list changesets')).changesets;
}

// The changeset's tab as its revert would leave it, written nowhere: Compare Versions' "Before a change"
// (docs/specs/013-workspace/compare-versions.md, CV9).
export async function apiChangesetBefore(
  ownerId: string,
  documentId: string,
  changesetId: string,
  shareCode: string | null,
): Promise<ChangesetBeforeResponse> {
  const headers = await apiHeaders(ownerId, { share: shareCode });
  // A link visitor with no identity has no caller to read as (the api would answer 400): refused unsent, as the api would.
  if (!hasCaller(headers)) {
    throw Object.assign(new Error('read the tab before a change: no caller'), { status: 401 });
  }
  const res = await apiFetch(
    `${API_BASE}/documents/${documentId}/changesets/${encodeURIComponent(changesetId)}/before`,
    { headers },
  );
  return expectOk<ChangesetBeforeResponse>(res, 'read the tab before a change');
}
