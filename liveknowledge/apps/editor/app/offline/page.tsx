import type { Metadata } from 'next';
import { OfflineRedirect } from '@liveworkspace/explorer/offline-redirect';

// The old Offline page: the documents kept only in this browser are listed by the Explorer on liveworkspace.app
// now (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"). A conversion an older link
// asks for goes to the item in the editor; anything else goes to /explorer/offline, which the router sends there.
export const metadata: Metadata = {
  title: 'Offline | liveknowledge',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OfflineRedirect app="liveknowledge" />;
}
