import type { Metadata } from 'next';
import { OfflineAction } from '@/components/dialogs/OfflineAction';

// The action page for an Offline document (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app"): the Explorer on liveworkspace.app sends Sync, Delete, Move and Archive here, and it goes straight
// back. No Explorer page: one card drawing what it does to the item, and a question only where one is needed.
export const metadata: Metadata = {
  title: 'Offline | liveknowledge',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OfflineAction />;
}
