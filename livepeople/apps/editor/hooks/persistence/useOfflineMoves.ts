'use client';

// Sync and Take Offline for someone, wherever they are listed.
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { useAccountBootstrap } from './useAccountBootstrap';
import { useToast } from '@/hooks/ui/useToast';
import { moveFailure, syncToAccount, takeOffline } from '@/lib/offline/move';
import { track } from '@/lib/telemetry';

type Moved = { id: string; name: string };

/** The page of whoever moved starts again from where their file now is. */
function follow(id: string, now = id) {
  const page = (of: string) => `/person/${encodeURIComponent(of)}`;
  if (window.location.pathname !== page(id)) return;
  if (now === id) window.location.reload();
  else window.location.replace(`${page(now)}${window.location.hash}`);
}

export function useOfflineMoves() {
  const confirm = useConfirm();
  const toast = useToast();
  const { accountUserId, accountDisplayName } = useAccountBootstrap();
  const who = accountUserId ? { id: accountUserId, name: accountDisplayName ?? '' } : null;
  return {
    syncToCloud: async ({ id, name }: Moved, close: () => void = () => {}) => {
      if (!who) return;
      close();
      try {
        const synced = await syncToAccount(id, who);
        track('Document', 'Moved', 'SavedToCloud');
        toast.success(`${toastName(name) ?? 'They'} synced to your account`);
        follow(id, synced);
      } catch (err) {
        toast.error(moveFailure(err));
      }
    },
    takeOffline: async ({ id, name }: Moved, close: () => void = () => {}) => {
      if (!who) return;
      close();
      const sure = await confirm({
        title: `Take “${name}” Offline?`,
        message:
          'This removes them from your account and every other device, for everyone they are shared with. They will exist only in this browser, with no backup. Automations and snapshots go.',
        confirmLabel: 'Take Offline',
      });
      if (!sure) return;
      try {
        await takeOffline(id, who);
        track('Document', 'Moved', 'TakenOffline');
        follow(id);
      } catch {
        toast.error(
          `Couldn’t take ${toastName(name) ?? 'this person'} offline. They are safe in your account.`,
        );
      }
    },
  };
}
