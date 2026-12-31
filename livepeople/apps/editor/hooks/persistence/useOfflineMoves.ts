'use client';

// Sync and Take Offline for someone, wherever they are listed.
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { useAccountBootstrap } from './useAccountBootstrap';
import { useToast } from '@/hooks/ui/useToast';
import { moveFailure, syncToAccount, takeOffline } from '@/lib/offline/move';
import { track } from '@/lib/telemetry';

type Moved = { id: string; name: string };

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
        await syncToAccount(id, who);
        track('Document', 'Moved', 'SavedToCloud');
        toast.success(`${toastName(name) ?? 'They'} synced to your account`);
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
          'This removes them from your account and every other device, for everyone they are shared with. They will exist only in this browser, with no backup. Automations and version history go.',
        confirmLabel: 'Take Offline',
      });
      if (!sure) return;
      try {
        await takeOffline(id, who);
        track('Document', 'Moved', 'TakenOffline');
      } catch {
        toast.error(
          `Couldn’t take ${toastName(name) ?? 'this person'} offline. They are safe in your account.`,
        );
      }
    },
  };
}
