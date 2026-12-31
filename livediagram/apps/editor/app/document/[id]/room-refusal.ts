import { isArchivedLoadError } from '@liveworkspace/workbench/lib/archived';
import { apiLoadDocument, apiLoadShared } from '@/lib/api-client';
import { isDocumentTrashedError, isTrashedInIndex } from '@/lib/document-trashed';

// Why the realtime room turned a join away (docs/specs/013-workspace/trash.md). A document trashed between the
// editor's load and its join refuses the upgrade, which the browser reports only as an abnormal close; REST
// names the reason. The editor repeats its own load, through the share link for a visitor or as the owner
// otherwise; a canvas the owner's load no longer finds is asked of the index, which keeps its trashed item. Only a
// trashed answer counts: a network blip or a password gate leaves the editor as it is.
export async function joinRefusedBecauseTrashed(args: {
  documentId: string;
  selfId: string;
  shareCode: string | null;
  // Shown inside another page: a link that opens nothing any more, or an archived file, counts as gone too
  // (liveworkspace one-explorer.md "Put away while open in an embed").
  embed?: boolean;
}): Promise<boolean> {
  try {
    if (args.shareCode) {
      const shared = await apiLoadShared(args.shareCode, args.selfId);
      return args.embed === true && shared === null;
    }
    const document = await apiLoadDocument(args.selfId, args.documentId);
    return document === null && (await isTrashedInIndex(args.documentId));
  } catch (err) {
    return isDocumentTrashedError(err) || (args.embed === true && isArchivedLoadError(err));
  }
}
