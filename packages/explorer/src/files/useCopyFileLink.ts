import { useCallback } from 'react';
import type { Item } from '@liveworkspace/index-client';
import { useExplorer } from '../explorer/context';
import { fileHref } from './href';

/** Copies a file's own address: for whoever may open it already (Share makes a link for anyone else). */
export function useCopyFileLink(): (item: Item) => Promise<void> {
  const { toast } = useExplorer();
  return useCallback(
    async (item) => {
      try {
        await navigator.clipboard.writeText(new URL(fileHref(item), window.location.href).href);
        toast.show('Link copied.', { tone: 'success' });
      } catch {
        toast.error('Couldn’t copy the link. Try again.');
      }
    },
    [toast],
  );
}
