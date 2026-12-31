'use client';

// The Explorer's Sync, Take Offline and Delete for someone kept here arrive in this app's address, as only its own
// origin holds their file.
import { useConversionHandoff } from '@liveworkspace/explorer/conversion-handoff';
import { readThisBrowserConversion } from '@liveworkspace/explorer/this-browser';
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { removeThisBrowserItem } from '@liveworkspace/workbench/lib/this-browser-remove';
import { useState, useSyncExternalStore } from 'react';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useOfflineMoves } from '@/hooks/persistence/useOfflineMoves';
import { useToast } from '@/hooks/ui/useToast';
import { listKept, removeKept } from '@/lib/offline/kept';

const NEVER = () => () => {};

export function ConversionHandoff() {
  const inAddress = useSyncExternalStore(
    NEVER,
    () => readThisBrowserConversion(window.location.search) !== null,
    () => false,
  );
  const [asked, setAsked] = useState(false);
  if (inAddress && !asked) setAsked(true);
  return asked ? <Run /> : null;
}

function Run() {
  const { accountUserId } = useAccountBootstrap();
  const toast = useToast();
  useConversionHandoff({
    ownerId: accountUserId ?? null,
    signedIn: !!accountUserId,
    app: 'livepeople',
    noun: 'person',
    conversions: useOfflineMoves(),
    confirm: useConfirm(),
    toastError: toast.error,
    getItem: (id) => indexClient.getItem(id),
    listKept,
    remove: (id) =>
      removeThisBrowserItem(id, id, {
        remove: removeKept,
        tombstone: () => {},
        leave: () => window.location.assign(explorerHref('offline')),
      }),
  });
  return null;
}
