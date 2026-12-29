'use client';

import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useToast } from '@/hooks/ui/useToast';
import { fetchSharedTabsNotice } from '@/lib/shared-tabs-notice';
import { track } from '@/lib/telemetry';
import {
  ConversionInProgressError,
  conversionInProgress,
  saveOfflineToCloud,
  syncFailureMessage,
  takeCloudOffline,
} from '@/lib/offline/offline-convert';

// Offline Mode conversions (docs/specs/006-site/offline-mode.md) for the menus that offer them: the editor's
// Explorer panel's item menu (Take Offline, useOfflineItemMenu) and Offline's rows (Sync Site).
// `syncToCloud` uploads an offline site to the account; `takeOffline` pulls a cloud site down and deletes
// the server copy (gated by a confirm). Neither reloads the page: the one open in this editor moves in place (useSyncInPlace, useTakeOfflineInPlace), and
// the Explorer loads its lists again once the returned promise settles. A second conversion
// of the same site while one runs does nothing: the guard is the conversion's own (offline-convert), not this
// hook's state, which goes with the menu the moment it closes. `close` runs first to dismiss the caller's menu.
type ConvertedSite = { id: string; name: string; shareCode?: string | null };

export function useOfflineConversions(ownerId: string | null) {
  const confirm = useConfirm();
  const toast = useToast();
  const editor = useOptionalEditorContext();
  const isOpen = (id: string) => editor?.siteId === id;
  const syncToCloud = async (liveDoc: ConvertedSite, close: () => void = () => {}) => {
    if (!ownerId || conversionInProgress(liveDoc.id)) return;
    close();
    try {
      if (editor && isOpen(liveDoc.id)) {
        await editor.syncToCloud();
      } else {
        await saveOfflineToCloud(liveDoc.id, ownerId);
        track('Document', 'Moved', 'SavedToCloud');
      }
    } catch (e) {
      // Stays offline. A conversion already running reports for itself.
      if (!(e instanceof ConversionInProgressError))
        toast.error(syncFailureMessage(e, liveDoc.name));
    }
  };

  const takeOffline = async (liveDoc: ConvertedSite, close: () => void = () => {}) => {
    if (!ownerId || conversionInProgress(liveDoc.id)) return;
    close();
    // A shared tab stays in its other sites and forks here (docs/specs/006-site/offline-mode.md).
    const notice = await fetchSharedTabsNotice(ownerId, liveDoc.id, 'offline');
    const ok = await confirm({
      title: `Take “${liveDoc.name}” Offline?`,
      message: [
        'This removes it from your account and every other device. It will exist only in this browser, with no backup.',
        notice,
      ]
        .filter(Boolean)
        .join(' '),
      confirmLabel: 'Take Offline',
    });
    if (!ok) return;
    try {
      if (editor && isOpen(liveDoc.id)) {
        await editor.takeOfflineInPlace();
        return;
      }
      await takeCloudOffline(liveDoc.id, ownerId, liveDoc.shareCode ?? null);
      track('Document', 'Moved', 'TakenOffline');
    } catch (e) {
      // Stays on the server (aborts roll the local copy back). A conversion already running
      // reports for itself.
      if (e instanceof ConversionInProgressError) return;
      toast.error(
        `Couldn’t take ${toastName(liveDoc.name) ?? 'this site'} offline. It’s safe on the server.`,
      );
    }
  };

  return { syncToCloud, takeOffline };
}

// The same, for one site's row.
export function useOfflineConversion(
  liveDoc: ConvertedSite,
  ownerId: string | null,
  close: () => void,
) {
  const { syncToCloud, takeOffline } = useOfflineConversions(ownerId);
  return {
    syncToCloud: () => syncToCloud(liveDoc, close),
    takeOffline: () => takeOffline(liveDoc, close),
  };
}
