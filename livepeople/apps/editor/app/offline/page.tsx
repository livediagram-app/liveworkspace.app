import type { Metadata } from 'next';
import { OfflineRedirect } from '@liveworkspace/explorer/offline-redirect';

// The people kept only in this browser are listed by the Explorer on liveworkspace.app
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"). A link that asks for a
// conversion goes to the person in the editor; anything else goes to /explorer/offline.
export const metadata: Metadata = {
  title: 'Offline | livepeople',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OfflineRedirect app="livepeople" />;
}
