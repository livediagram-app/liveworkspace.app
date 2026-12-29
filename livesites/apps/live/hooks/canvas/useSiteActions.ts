// The editor's verbs on whole sites: open one, start a new one, copy the open one, delete the open one. Sites are
// items of the central index (liveworkspace/docs/specs/004-index/one-explorer-contracts.md), so copy and delete go there; the index
// asks this app's api to copy the content. Everything else a site's row offers (move, rename, the
// Trash) is the shared Explorer's.
//
// Navigation is deliberately a hard `window.location.assign` rather
// than client routing: the editor's hydration path owns identity +
// load, and the current site is already autosaved, so a reload is
// the simplest correct handoff (docs/specs/007-editor/new-site-route.md).

import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { track } from '@/lib/telemetry';
import type { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { trashOpenSite } from '@/lib/site-delete-undo';
import { useToast } from '@/hooks/ui/useToast';
import { getSessionSharePassword } from '@/lib/api-client';
import { SITE_FAILURE } from '@/lib/write-failure-copy';

type SiteActionsDeps = {
  siteId: string | null;
  siteName: string;
  confirm: ReturnType<typeof useConfirm>;
  copying: boolean;
  setCopying: (copying: boolean) => void;
  // The link this session came in on: a visitor's copy reads the site through it.
  sessionShareCode: string | null;
};

export function useSiteActions(deps: SiteActionsDeps) {
  const { siteId, siteName, copying, setCopying, sessionShareCode } = deps;
  const toast = useToast();

  const openSite = (id: string, shareCode?: string) => {
    const query = shareCode ? `?s=${encodeURIComponent(shareCode)}` : '';
    window.location.assign(`${window.location.origin}/site/${encodeURIComponent(id)}${query}`);
  };

  // New, from the editor: the /new flow (docs/specs/007-editor/new-site-route.md). The open site is saved.
  const newSite = () => {
    if (typeof window === 'undefined') return;
    window.location.assign(`${window.location.origin}/new`);
  };

  // A copy of the open site into the person's own: the index makes it and has this app copy the content, then the
  // editor opens it.
  const makeCopy = async () => {
    if (!siteId || copying) return;
    setCopying(true);
    try {
      const share = sessionShareCode
        ? { code: sessionShareCode, password: getSessionSharePassword() }
        : null;
      const { item } = await indexClient.copyItem(siteId, {}, share);
      track('Document', 'Duplicated', 'Copy');
      window.location.assign(`${window.location.origin}/site/${encodeURIComponent(item.id)}`);
    } catch {
      // Let the person try again.
      setCopying(false);
      toast.error(SITE_FAILURE.duplicate(siteName));
    }
  };

  // The command palette's Delete Site, as every delete (docs/specs/013-workspace/trash.md "Deleting"): nothing is
  // asked, the site stops saving and goes to the Trash, and the Explorer offers the Undo. Another site's id (none
  // today) goes the same way without leaving.
  const deleteSite = async (id: string) => {
    const ok =
      id === siteId
        ? await trashOpenSite(id, siteName)
        : await indexClient.deleteItem(id).then(
            () => (track('Document', 'Deleted'), true),
            () => false,
          );
    if (!ok) toast.error(SITE_FAILURE.delete(id === siteId ? siteName : undefined));
  };

  return { newSite, openSite, makeCopy, deleteSite };
}
