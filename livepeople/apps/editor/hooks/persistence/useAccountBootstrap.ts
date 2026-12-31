'use client';

import { createUseAccountBootstrap } from '@liveworkspace/workbench/hooks/persistence/useAccountBootstrap';
import { registerTokenProvider } from '@/lib/api/core';
import { inboxSnapshot } from '@/lib/offline/kept';

export const useAccountBootstrap = createUseAccountBootstrap({
  useWorkbenchSession: () => null,
  registerTokenProvider,
  clearGuestToken: () => {},
  inboxSnapshot: { setAccount: (id) => inboxSnapshot.setAccount(id) },
});
