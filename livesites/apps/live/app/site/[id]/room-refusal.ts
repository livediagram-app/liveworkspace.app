import { apiLoadSite, apiLoadShared } from '@/lib/api-client';
import { isSiteTrashedError } from '@/lib/site-trashed';

// Why the realtime room turned a join away (docs/specs/013-workspace/trash.md). A site trashed between the
// editor's load and its join refuses the upgrade, which the browser reports only as an abnormal close; REST
// names the reason. The editor repeats its own load, through the share link for a visitor or as the owner
// otherwise, and only a trashed answer counts: a network blip or a password gate leaves the editor as it is.
export async function joinRefusedBecauseTrashed(args: {
  siteId: string;
  selfId: string;
  shareCode: string | null;
}): Promise<boolean> {
  try {
    if (args.shareCode) await apiLoadShared(args.shareCode, args.selfId, args.siteId);
    else await apiLoadSite(args.selfId, args.siteId);
    return false;
  } catch (err) {
    return isSiteTrashedError(err);
  }
}
