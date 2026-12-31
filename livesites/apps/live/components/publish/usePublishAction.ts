// One of the panel's door calls (Roll Back, Change Address, a domain's Check Again): busy while it runs, the server's
// answer taken as the new status, a refusal kept to say beside the control that made it.
import { useCallback, useState } from 'react';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { PublishRequestError, type PublishWho } from './publish-client';
import {
  acceptStatus,
  getPublishState,
  isRoleRefusal,
  refreshPublishStatus,
} from './publish-store';
import { ERROR_WORDS } from './publish-words';

export function usePublishAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const run = useCallback(
    async (
      key: string,
      call: (who: PublishWho, siteId: string) => Promise<PublishStatus>,
    ): Promise<boolean> => {
      const { who, siteId } = getPublishState();
      if (!who || !siteId) return false;
      setBusy(key);
      setError(null);
      try {
        acceptStatus(siteId, await call(who, siteId));
        return true;
      } catch (err) {
        const refusal = err instanceof PublishRequestError ? err.refusal : null;
        setError({
          key,
          message: refusal?.message || ERROR_WORDS[refusal?.error ?? 'publish_failed'],
        });
        // The role may have changed under the panel: the status read again takes away what it no longer allows.
        if (isRoleRefusal(refusal?.error)) void refreshPublishStatus();
        return false;
      } finally {
        setBusy(null);
      }
    },
    [],
  );
  return { busy, error, run, clearError: () => setError(null) };
}
